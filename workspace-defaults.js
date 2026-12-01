/* Grist evaluates these trigger formulas with the authenticated user of the write. */
window.workspaceDefaults = (() => {
  const fields = [['actions', 'Responsable'], ['notes', 'ParticipantsInternes']];
  const participants = 'gristHelper_SuiviParticipants';
  function formula(table, email, list, withGuests) {
    const empty = list ? '[]' : 'None';
    return [
      ...(withGuests ? [`guests = list($${participants})`, ''] : []),
      'if not user or not user.IsLoggedIn or not user.Email:',
      '  return ' + (withGuests ? 'guests' : empty),
      'email = user.Email.strip().casefold()',
      `matches = [person for person in ${table}.all if (person.${email} or '').strip().casefold() == email]`,
      ...(withGuests ? ['return guests + [person for person in matches if person not in guests] if len(matches) == 1 else guests'] :
        ['return ' + (list ? 'matches' : 'matches[0]') + ' if len(matches) == 1 else ' + empty]),
    ].join('\n');
  }
  function mergesParticipants(m, helper, team, email) {
    return !!m && !!helper && !helper.isFormula && helper.type === 'RefList:' + team &&
      isAccountDefault('notes', 'ParticipantsInternes', m, team, email);
  }
  function isAccountDefault(kind, field, m, team, email) {
    return !!m?.formula && fields.some(([k, f]) => k === kind && f === field) &&
      Number(m.recalcWhen || 0) === 0 && !m.recalcDeps?.length &&
      m.formula === formula(team, email, m.type.startsWith('RefList:'), kind === 'notes' && m.type.startsWith('RefList:'));
  }
  function plan(team, email, column) {
    const changes = [], issues = [];
    if (![team, email].every(value => /^[A-Za-z_][A-Za-z0-9_]*$/.test(value || '')))
      return { changes, issues: ['Mappez la table Équipe et sa colonne E-mail.'] };
    for (const [kind, field] of fields) {
      const m = column(kind, field);
      if (!m || m.isFormula || !['Ref:' + team, 'RefList:' + team].includes(m.type)) {
        issues.push(`Mappez ${field} vers une référence modifiable à Équipe.`);
        continue;
      }
      const withGuests = kind === 'notes' && m.type.startsWith('RefList:');
      const value = formula(team, email, m.type.startsWith('RefList:'), withGuests);
      if (m.formula && !isAccountDefault(kind, field, m, team, email)) {
        issues.push(`Une formule existe déjà dans ${m.table}.${m.colId}. Vérifiez sa configuration dans Grist.`);
        continue;
      }
      if (withGuests) {
        const helper = column(kind, participants);
        if (helper && (helper.type !== m.type || helper.isFormula)) {
          issues.push(`La colonne technique ${m.table}.${participants} a un type incompatible.`);
          continue;
        }
        if (!helper) changes.push(['AddColumn', m.table, participants, { type: m.type, isFormula: false, formula: '' }]);
      }
      if (!m.formula) changes.push(['ModifyColumn', m.table, m.colId, { formula: value, recalcWhen: 0, recalcDeps: null }]);
    }
    return { changes, issues };
  }
  return { fields, participants, mergesParticipants, isAccountDefault, plan };
})();
