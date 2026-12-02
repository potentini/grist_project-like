/* Grist applies the row rules using the active account, including View As. */
window.workspaceIdentity = (() => {
  const table = "Suivi_Identite";
  const member = "Collaborateur";
  const email = "Email";
  const memo = "grist_project-like · identité du suivi v1";
  const ownerRule = ["user.Access == OWNER and rec.id == 1 and rec.Collaborateur == 0", "+R"];
  const legacyPolicy = [
    ["user.Access != OWNER", "-CUD"],
    ["user.IsLoggedIn and user.Email and rec.Collaborateur > 0 and user.Email.lower() == rec.Email", "+R"],
    ["", "-R"],
  ];
  const policy = [...legacyPolicy.slice(0, -1), ownerRule, legacyPolicy.at(-1)];
  const ruleAction = (resource, rulePos, [aclFormula, permissionsText]) =>
    ["AddRecord", "_grist_ACLRules", null, { resource, aclFormula, permissionsText, rulePos, memo }];

  function matchesSchema(columns, team) {
    return !!team && columns.some(column => column.table === table &&
      column.colId === member && column.type === "Ref:" + team);
  }

  function profile(rows) {
    const owner = rows.some(row => row.id === 1 && row[member] === 0);
    const members = owner ? rows.filter(row => row.id !== 1) : rows;
    if (members.length > 1 || members.some(row => !Number.isSafeInteger(row[member]) || row[member] <= 0))
      return { id: null, owner: false };
    return { id: members[0]?.[member] ?? null, owner };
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
      const samePolicy = expected => installed.length === expected.length && installed.every((rule, i) =>
        rule.memo === memo && rule.aclFormula === expected[i][0] && rule.permissionsText === expected[i][1]);
      if (expectedResource && matchesSchema(columns, team) && emailField?.isFormula && emailField.formula?.trim() === formula) {
        if (samePolicy(policy)) return [];
        if (samePolicy(legacyPolicy)) {
          const prior = Number(installed[1].rulePos), after = Number(installed[2].rulePos);
          const position = prior + (after - prior) / 2;
          if (position > prior && position < after) return [
            ruleAction(Number(expectedResource.id), position, ownerRule),
            ["AddRecord", table, null, { [member]: 0 }],
          ];
        }
      }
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
      ...policy.map((rule, index) => ruleAction(-1, position + index + 1, rule)),
      // One blank row is visible to owners; the other makes an unfiltered table ambiguous.
      ["BulkAddRecord", table, Array(people.length + 2).fill(null), { [member]: [0, ...people.map(row => row.id), 0] }],
    ];
  }
  return { table, matchesSchema, profile, plan };
})();
