/* Build Grist formulas and access rules from the saved mapping. */
window.workspaceAccess = (() => {
  const protectedKinds = ["notes", "points", "actions"];
  const hierarchy = ["projects", "streams", "tasks"];
  const kinds = [...hierarchy, ...protectedKinds, "team"];
  const attribute = "SuiviCollaborateur";
  const memo = "grist_project-like · accès au suivi v1";

  const helpers = `def refs(value):
  if not value:
    return []
  return [value] if isinstance(value.id, int) else list(value)

def ids(value):
  return {row.id for row in refs(value) if row.id}

`;
  const finish = 'return sorted(lecteurs)';
  const safeIdentifier = value => /^[A-Za-z_][A-Za-z0-9_]*$/.test(value || "");

  function prepare(mapping, columns) {
    const tables = Object.fromEntries(kinds.map(kind => [kind, mapping[kind]?.table]));
    if (!Object.values(tables).every(safeIdentifier) || new Set(Object.values(tables)).size !== kinds.length)
      throw Error("Enregistrez une table distincte dans le mapping pour chaque type d’élément et pour l’équipe.");
    function field(kind, key, target, listOnly = false, optional = false) {
      const name = mapping[kind].fields?.[key];
      if (!name && optional) return null;
      const col = columns.find(entry => entry.table === tables[kind] && entry.colId === name);
      const types = target ? [`RefList:${tables[target]}`, ...(listOnly ? [] : [`Ref:${tables[target]}`])] : ["Text"];
      if (!safeIdentifier(name) || !col || col.isFormula || !types.includes(col.type) ||
          col.formula && !window.workspaceDefaults?.isAccountDefault(kind, key, col, tables.team, mapping.team.fields?.Email))
        throw Error(`Vérifiez le champ ${tables[kind]}.${name || key} dans le mapping et son type dans Grist.`);
      return name;
    }

    const email = field("team", "Email");
    const responsible = Object.fromEntries([...hierarchy, "notes", "actions"].map(kind => [
      kind, field(kind, "Responsable", "team", false, kind === "notes"),
    ]));
    const participants = field("notes", "ParticipantsInternes", "team");
    const reported = field("notes", "PointsReportes", "points", true);
    const pointMeeting = field("points", "NoteOrigine", "notes");
    const actionMeeting = field("actions", "NoteOrigine", "notes");
    const actionPoint = field("actions", "PointOrigine", "points");
    const links = {
      notes: ["Projet", "Chantiers", "Taches"],
      points: ["Projets", "Chantiers", "Taches"],
      actions: ["Projet", "Chantier", "Tache"],
    };
    const linkedReaders = kind => links[kind].map((key, index) => {
      const target = hierarchy[index];
      const ref = field(kind, key, target);
      return `for item in refs($${ref}):\n  lecteurs |= ids(item.${responsible[target]})\n`;
    }).join("");

    const fromOriginResponsibles = responsible.notes
      ? `for reunion in refs($${pointMeeting}):\n  lecteurs |= ids(reunion.${responsible.notes})\n` : "";
    const formulas = [
      ["notes", "ACL_Lecteurs", "team", helpers +
        `lecteurs = ids($${participants})\n` +
        (responsible.notes ? `lecteurs |= ids($${responsible.notes})\n` : "") + linkedReaders("notes") + finish],
      ["points", "ACL_Reunions", "notes", helpers +
        `reunions = ids($${pointMeeting})\nreunions.update(${tables.notes}.lookupRecords(${reported}=CONTAINS($id)).id)\nreturn sorted(reunions)`],
      ["points", "ACL_Lecteurs", "team", helpers + "lecteurs = set()\n" + linkedReaders("points") +
        `for reunion in refs($ACL_Reunions):\n  lecteurs |= ids(reunion.${participants})\n` + fromOriginResponsibles + finish],
      ["actions", "ACL_Lecteurs", "team", helpers + `lecteurs = ids($${responsible.actions})\n` +
        linkedReaders("actions") +
        `for reunion in refs($${actionMeeting}):\n  lecteurs |= ids(reunion.ACL_Lecteurs)\n` +
        `for point in refs($${actionPoint}):\n  lecteurs |= ids(point.ACL_Lecteurs)\n` + finish],
    ];
    const formulaActions = [];
    for (const [kind, name, target, formula] of formulas) {
      const table = tables[kind], type = "RefList:" + tables[target];
      const column = columns.find(col => col.table === table && col.colId === name);
      if (!column) formulaActions.push(["AddVisibleColumn", table, name, { type, isFormula: true, formula }]);
      else if (column.type !== type || !column.isFormula || column.formula.trim() !== formula.trim())
        throw Error(`La colonne ${table}.${name} contient une autre configuration. Conservez vos règles et vérifiez-les dans Grist.`);
    }

    const all = "user.Access == OWNER";
    const collaborator = `user.IsLoggedIn and user.${attribute}.id > 0`;
    const reader = `${collaborator} and user.${attribute}.id in rec.ACL_Lecteurs`;
    const editor = "user.Access == EDITOR and ";
    const spec = [
      { table: "*", columns: "*", condition: "user.Access != OWNER", permissions: "-S" },
      { table: "*", columns: "*", userAttributes: JSON.stringify({
        name: attribute, tableId: tables.team, lookupColId: email, charId: "Email",
      }) },
    ];
    for (const kind of protectedKinds) {
      const table = tables[kind];
      const newRow = editor + collaborator + (kind === "notes" ? ` and not newRec.${reported}` : "");
      spec.push(
        { table, columns: "*", condition: all, permissions: "+CRUD" },
        { table, columns: "*", condition: editor + reader, permissions: "+RU" },
        { table, columns: "*", condition: reader, permissions: "+R" },
        { table, columns: "*", condition: newRow, permissions: "+C" },
        { table, columns: "*", condition: "", permissions: "-CRUD" },
      );
    }
    const protectUpdate = (table, columns) => ({ table, columns, condition: "user.Access != OWNER", permissions: "-U" });
    spec.push(protectUpdate(tables.notes, reported), protectUpdate(tables.team, email));
    spec.push({ table: tables.team, columns: "*", condition: "user.Access != OWNER", permissions: "-CD" });
    for (const kind of hierarchy) spec.push(protectUpdate(tables[kind], responsible[kind]));

    return { tables, email, formulaActions, spec };
  }

  function validateDirectory(directory, email) {
    if (!directory.length) throw Error("Renseignez d’abord les adresses des collaborateurs dans Grist.");
    const seen = new Set();
    for (const row of directory) {
      const value = row[email];
      if (typeof value !== "string" || !/^[^\s@]+@[^\s@]+$/.test(value) ||
          value.toLowerCase() === "anon@getgrist.com")
        throw Error("Renseignez une adresse de compte Grist pour chaque ligne de l’annuaire.");
      const key = value.toLowerCase();
      if (seen.has(key)) throw Error("Les adresses de l’annuaire doivent être uniques.");
      seen.add(key);
    }
  }

  function rulesPlan({ tables, spec }, resources, rules) {
    // The seed resource in a blank Grist document provides a read check for non-owner sessions.
    if (!resources.length) throw Error("Ouvrez cet assistant en tant que propriétaire du document Grist.");
    const affected = new Set(Object.values(tables));
    const byId = new Map(resources.map(row => [Number(row.id), row]));
    const key = (table, columns) => JSON.stringify([table, columns]);
    const signature = (table, columns, condition, permissions, userAttributes) =>
      JSON.stringify([table, columns, condition || "", permissions || "", userAttributes || ""]);
    const sortGroups = (a, b) => a.resource.localeCompare(b.resource);
    const proposed = spec.map(rule => ({
      resource: key(rule.table, rule.columns),
      signature: signature(rule.table, rule.columns, rule.condition, rule.permissions, rule.userAttributes),
    }));
    const installed = [];
    for (const rule of rules) {
      const resource = byId.get(Number(rule.resource));
      if (!resource) continue;
      if (rule.memo === memo) {
        installed.push({
          resource: key(resource.tableId, resource.colIds),
          position: Number(rule.rulePos),
          signature: signature(resource.tableId, resource.colIds, rule.aclFormula, rule.permissionsText, rule.userAttributes),
        });
        continue;
      }
      if (rule.userAttributes) {
        let existingAttribute;
        try { existingAttribute = JSON.parse(rule.userAttributes).name; }
        catch { throw Error("Une règle d’attribut utilisateur doit être vérifiée dans Grist."); }
        if (existingAttribute === attribute) throw Error("L’attribut SuiviCollaborateur existe déjà. Vérifiez les règles dans Grist.");
      }
      const globalRule = resource.tableId === "*" && rule.permissionsText &&
        /[RUCD]|all|none|[+][^-]*S/i.test(rule.permissionsText);
      const existingScope = affected.has(resource.tableId) || globalRule ||
        resource.tableId === "*SPECIAL" && ["FullCopies", "SeedRule"].includes(resource.colIds);
      if (existingScope) throw Error("Des règles d’accès existent déjà pour ce périmètre. Vérifiez-les dans Grist.");
    }
    if (installed.length) {
      const ordered = installed.sort((a, b) => sortGroups(a, b) || a.position - b.position);
      const expected = proposed.sort(sortGroups);
      if (ordered.length !== expected.length || ordered.some(({ signature }, index) => signature !== expected[index].signature))
        throw Error("Les règles de cet assistant ont changé. Vérifiez-les dans Grist.");
      return { active: true, actions: [] };
    }

    const actions = [];
    const ids = new Map(resources.map(row => [key(row.tableId, row.colIds), Number(row.id)]));
    let next = -1;
    let position = rules.reduce((last, rule) => Math.max(last, Number(rule.rulePos) || 0), 0);
    for (const rule of spec) {
      const resourceKey = key(rule.table, rule.columns);
      if (!ids.has(resourceKey)) {
        ids.set(resourceKey, next);
        actions.push(["AddRecord", "_grist_ACLResources", next--, { tableId: rule.table, colIds: rule.columns }]);
      }
      actions.push(["AddRecord", "_grist_ACLRules", null, {
        resource: ids.get(resourceKey),
        aclFormula: rule.condition || "",
        permissionsText: rule.permissions || "",
        userAttributes: rule.userAttributes || "",
        rulePos: ++position,
        memo,
      }]);
    }
    return { active: false, actions };
  }

  return { prepare, validateDirectory, rulesPlan };
})();
