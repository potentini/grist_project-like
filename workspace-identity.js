/* Grist applies the row rules using the active account, including View As. */
window.workspaceIdentity = (() => {
  const table = "Suivi_Identite";
  const member = "Collaborateur";
  const email = "Email";
  const memo = "grist_project-like · identité du suivi v1";
  const policy = [
    ["user.Access != OWNER", "-CUD"],
    ["user.IsLoggedIn and user.Email and rec.Collaborateur > 0 and user.Email.lower() == rec.Email", "+R"],
    ["", "-R"],
  ];

  function matchesSchema(columns, team) {
    return !!team && columns.some(column => column.table === table &&
      column.colId === member && column.type === "Ref:" + team);
  }

  function identify(rows) {
    if (rows.length !== 1) return null;
    const id = rows[0][member];
    return Number.isSafeInteger(id) && id > 0 ? id : null;
  }

  function plan({ team, emailColumn, directory, tables, columns, resources, rules }) {
    if (!resources.length) throw Error("Ouvrez l’assistant avec le compte propriétaire, hors du mode Voir en tant que.");
    if (!team || !/^[A-Za-z_][A-Za-z0-9_]*$/.test(emailColumn || ""))
      throw Error("Mappez la table Équipe et sa colonne E-mail.");
    const formula = `return ($${member}.${emailColumn} or "").strip().lower() if $${member} else ""`;
    const related = resources.filter(resource => resource.tableId === table);
    if (tables.some(entry => entry.tableId === table) || related.length) {
      const expectedResource = related.length === 1 && related[0].colIds === "*" ? related[0] : null;
      const installed = rules.filter(rule => Number(rule.resource) === Number(expectedResource?.id))
        .sort((a, b) => Number(a.rulePos) - Number(b.rulePos));
      const emailField = columns.find(column => column.table === table && column.colId === email);
      if (expectedResource && matchesSchema(columns, team) && emailField?.isFormula && emailField.formula?.trim() === formula &&
          installed.length === policy.length && installed.every((rule, i) =>
            rule.memo === memo && rule.aclFormula === policy[i][0] && rule.permissionsText === policy[i][1])) return [];
      throw Error("La table Suivi_Identite ou ses règles diffèrent de la configuration attendue. Vérifiez-les dans Grist.");
    }
    const people = directory.filter(row => String(row[emailColumn] ?? "").trim());
    window.workspaceAccess.validateDirectory(people.map(row => ({ [email]: String(row[emailColumn]).trim() })), email);
    const position = rules.reduce((max, rule) => Math.max(max, Number(rule.rulePos) || 0), 0);
    return [
      ["AddTable", table, [
        { id: member, type: "Ref:" + team, isFormula: false },
        { id: email, type: "Text", isFormula: true, formula },
      ]],
      ["AddRecord", "_grist_ACLResources", -1, { tableId: table, colIds: "*" }],
      ...policy.map(([aclFormula, permissionsText], index) => ["AddRecord", "_grist_ACLRules", null, {
        resource: -1, aclFormula, permissionsText, rulePos: position + index + 1, memo,
      }]),
      // A blank row means an unfiltered table with a single collaborator still yields more than one row.
      ["BulkAddRecord", table, Array(people.length + 1).fill(null), { [member]: [0, ...people.map(row => row.id)] }],
    ];
  }
  return { table, matchesSchema, identify, plan };
})();
