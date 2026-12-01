const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const context = { window: {} };
for (const name of ["workspace-access", "workspace-identity"])
  vm.runInNewContext(fs.readFileSync(require.resolve("../" + name + ".js"), "utf8"), context);

const { plan, identify, table } = context.window.workspaceIdentity;
const schema = {
  team: "Collaborateurs", emailColumn: "Adresse_email",
  directory: [{ id: 4, Adresse_email: "alice@example.test" }, { id: 9, Adresse_email: "lea@example.test" }, { id: 15, Adresse_email: "" }],
  tables: [{ tableId: "Collaborateurs" }], columns: [],
  resources: [{ id: 1, tableId: "*", colIds: "*" }],
  rules: [{ id: 1, resource: 1, rulePos: 7 }],
};
const actions = plan(schema);
const [creation, resource, ...rest] = actions;
const seed = rest.pop();
assert.equal(creation[1], table);
assert.equal(creation[2][0].type, "Ref:Collaborateurs");
assert.match(creation[2][1].formula, /\$Collaborateur\.Adresse_email/);
assert.equal(resource[3].tableId, table);
assert.equal(rest.length, 3);
assert.equal(rest[0][3].aclFormula, "user.Access != OWNER");
assert.equal(rest[1][3].aclFormula, "user.IsLoggedIn and user.Email and rec.Collaborateur > 0 and user.Email.lower() == rec.Email");
assert.equal(rest[2][3].permissionsText, "-R");
assert.equal(JSON.stringify(seed[3].Collaborateur), "[0,4,9]");
assert.equal(identify([{ Collaborateur: 4 }]), 4);
for (const rows of [[], [{ Collaborateur: 0 }], [{ Collaborateur: 9 }, { Collaborateur: 4 }]])
  assert.equal(identify(rows), null);

const installed = {
  ...schema,
  tables: [...schema.tables, { tableId: table }],
  columns: creation[2].map(({ id, ...column }) => ({ table, colId: id, ...column })),
  resources: [...schema.resources, { id: 2, ...resource[3] }],
  rules: [...schema.rules, ...rest.map(action => ({ ...action[3], resource: 2 }))],
};
assert.equal(plan(installed).length, 0);
assert.throws(() => plan({ ...installed, rules: installed.rules.slice(0, -1) }), /diffèrent/);
assert.throws(() => plan({ ...schema, tables: installed.tables }), /diffèrent/);
assert.throws(() => plan({ ...schema, resources: [] }), /propriétaire/);
assert.throws(() => plan({
  ...schema, directory: [...schema.directory, { id: 99, Adresse_email: " ALICE@example.test " }],
}), /uniques/);
console.log("PASS identity installation, scoped rules, repeat safety and ambiguous identity");
