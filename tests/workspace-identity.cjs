const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const context = { window: {} };
for (const name of ["workspace-access", "workspace-identity"])
  vm.runInNewContext(fs.readFileSync(require.resolve("../" + name + ".js"), "utf8"), context);

const { plan, profile, table } = context.window.workspaceIdentity;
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
assert.equal(rest.length, 4);
assert.equal(rest[0][3].aclFormula, "user.Access != OWNER");
assert.equal(rest[1][3].aclFormula, "user.IsLoggedIn and user.Email and rec.Collaborateur > 0 and user.Email.lower() == rec.Email");
assert.equal(rest[2][3].aclFormula, "user.Access == OWNER and rec.id == 1 and rec.Collaborateur == 0");
assert.equal(rest[3][3].permissionsText, "-R");
assert.equal(JSON.stringify(seed[3].Collaborateur), "[0,4,9,0]");
const account = { id: 2, Collaborateur: 4 };
const ownerMarker = { id: 1, Collaborateur: 0 };
assert.equal(JSON.stringify(profile([account])), '{"id":4,"owner":false}');
assert.equal(JSON.stringify(profile([ownerMarker, account])), '{"id":4,"owner":true}');
assert.equal(JSON.stringify(profile([ownerMarker])), '{"id":null,"owner":true}');
for (const rows of [[], [{ Collaborateur: 0 }], [account, { Collaborateur: 4 }], [ownerMarker, account, { id: 4, Collaborateur: 0 }]])
  assert.equal(JSON.stringify(profile(rows)), '{"id":null,"owner":false}');

const installed = {
  ...schema,
  tables: [...schema.tables, { tableId: table }],
  columns: creation[2].map(({ id, ...column }) => ({ table, colId: id, ...column })),
  resources: [...schema.resources, { id: 2, ...resource[3] }],
  rules: [...schema.rules, ...rest.map(action => ({ ...action[3], resource: 2 }))],
};
assert.equal(plan(installed).length, 0);
const previous = { ...installed, rules: installed.rules.filter(rule => rule.aclFormula !== rest[2][3].aclFormula) };
const [ownerAccess, controlRow] = plan(previous);
assert.equal(ownerAccess[3].aclFormula, rest[2][3].aclFormula);
assert.equal(ownerAccess[3].resource, 2);
assert.ok(ownerAccess[3].rulePos > previous.rules.at(-2).rulePos && ownerAccess[3].rulePos < previous.rules.at(-1).rulePos);
assert.equal(JSON.stringify(controlRow), '["AddRecord","Suivi_Identite",null,{"Collaborateur":0}]');
assert.throws(() => plan({ ...installed, rules: installed.rules.slice(0, -1) }), /diffèrent/);
assert.throws(() => plan({ ...schema, tables: installed.tables }), /diffèrent/);
assert.throws(() => plan({ ...schema, resources: [] }), /propriétaire/);
assert.throws(() => plan({
  ...schema, directory: [...schema.directory, { id: 99, Adresse_email: " ALICE@example.test " }],
}), /uniques/);
console.log("PASS identity installation, scoped rules, repeat safety and ambiguous identity");
