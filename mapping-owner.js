/* Grist normally exposes access-rule metadata only to the effective owner. */
window.canManageWorkspaceMapping = async api => {
  const rows = table => Array.isArray(table) ? table : (table?.id || []).map((id, i) =>
    Object.fromEntries(Object.keys(table).map(field => [field, table[field][i]])));
  try {
    const resources = rows(await api.docApi.fetchTable('_grist_ACLResources'));
    if (!resources.length) return false;
    // If reading rules was delegated, require the widget's owner-only identity marker.
    if (!resources.some(row => row.tableId === '*SPECIAL' && row.colIds === 'AccessRules')) return true;
    const identity = resources.find(row => row.tableId === 'Suivi_Identite' && row.colIds === '*');
    if (!identity) return false;
    const rules = rows(await api.docApi.fetchTable('_grist_ACLRules'));
    const policy = rules.filter(row => Number(row.resource) === Number(identity.id))
      .sort((a, b) => Number(a.rulePos) - Number(b.rulePos));
    const expected = [
      ['user.Access != OWNER', '-CUD'],
      ['user.IsLoggedIn and user.Email and rec.Collaborateur > 0 and user.Email.lower() == rec.Email', '+R'],
      ['user.Access == OWNER and rec.id == 1 and rec.Collaborateur == 0', '+R'],
      ['', '-R'],
    ];
    if (policy.length !== expected.length || !policy.every((row, i) =>
      row.aclFormula === expected[i][0] && row.permissionsText === expected[i][1])) return false;
    return rows(await api.docApi.fetchTable('Suivi_Identite')).some(row => row.id === 1 && row.Collaborateur === 0);
  } catch {
    return false;
  }
};
