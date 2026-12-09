/* Pure transaction planning for the meeting and action editors. No network or DOM. */
window.MeetingPointPlan = (() => {
  const comparable = value => Array.isArray(value) && value.length === 1 && value[0] === 'L' ? '' : value ?? '';
  const same = (a, b) => JSON.stringify(comparable(a)) === JSON.stringify(comparable(b));
  const values = v => Array.isArray(v) ? v.filter((x, i) => !(i === 0 && x === 'L')) : v == null || v === '' ? [] : [v];
  const fieldsByKind = { projects: 'Projets', streams: 'Chantiers', tasks: 'Taches' };
  const hierarchyFields = {
    notes: { projects: 'Projet', streams: 'Chantiers', tasks: 'Taches' },
    points: fieldsByKind,
    actions: { projects: 'Projet', streams: 'Chantier', tasks: 'Tache' },
  };
  const textLists = new Set(['Projets', 'Chantiers', 'Taches']);
  function needsHierarchyCompletion(kind, record, fields, col) {
    const links = hierarchyFields[kind];
    if (!links || record && !Object.values(links).some(field => Object.hasOwn(fields, col(kind, field)?.colId))) return false;
    return ['streams', 'tasks'].some(level => {
      const source = col(kind, links[level])?.colId;
      return source && values(Object.hasOwn(fields, source) ? fields[source] : record?.[source]).some(Boolean);
    });
  }
  function completeHierarchy(kind, record, fields, { fresh, cfg, col, inactive }) {
    if (!needsHierarchyCompletion(kind, record, fields, col)) return;
    const links = hierarchyFields[kind];
    const proposed = { ...record, ...fields };
    const read = (source, row, field, target) => {
      const m = col(source, field);
      if (!m || !row || !['Text', 'Ref:' + cfg(target).table, 'RefList:' + cfg(target).table].includes(m.type)) return [];
      const tokens = values(row[m.colId]).flatMap(value => m.type === 'Text' && textLists.has(field) ? String(value).split(',').map(s => s.trim()) : [value]);
      const rows = fresh[target] || [];
      return tokens.flatMap(value => {
        if (!value) return [];
        if (m.type !== 'Text') return rows.filter(item => item.id === Number(value));
        const found = rows.filter(item => String(item[cfg(target).fields?.Code] ?? '') === String(value));
        return found.length === 1 ? found : [];
      });
    };
    const distinct = rows => [...new Map(rows.map(row => [row.id, row])).values()];
    const append = (target, candidates) => {
      const field = links[target], m = col(kind, field);
      if (!m || m.isFormula || !['Text', 'Ref:' + cfg(target).table, 'RefList:' + cfg(target).table].includes(m.type)) return;
      const text = m.type === 'Text', list = m.type.startsWith('RefList:') || text && textLists.has(field);
      const existing = values(proposed[m.colId]).flatMap(value => text && list ? String(value).split(',').map(s => s.trim()) : [value]).filter(Boolean);
      const derived = distinct(candidates).filter(row => !inactive(target, row)).flatMap(row => {
        if (!text) return [row.id];
        const colId = cfg(target).fields?.Code, code = row[colId];
        if (!code || String(code).includes(',')) return [];
        return (fresh[target] || []).filter(item => String(item[colId]) === String(code)).length === 1 ? [String(code)] : [];
      });
      if (!derived.length || !list && (existing.length || derived.length !== 1)) return;
      const added = derived.filter(value => !existing.some(other => String(other) === String(value)));
      if (!added.length) return;
      fields[m.colId] = text ? [...existing, ...added].join(', ') : list ? ['L', ...existing.map(Number), ...added] : added[0];
    };
    const fromTasks = read(kind, proposed, links.tasks, 'tasks').flatMap(task => read('tasks', task, 'Chantier', 'streams'));
    const streams = distinct([...read(kind, proposed, links.streams, 'streams'), ...fromTasks]);
    append('streams', fromTasks);
    append('projects', streams.flatMap(stream => read('streams', stream, 'Projet', 'projects')));
  }
  function make(ctx) {
    const { kind, record, fields, state, fresh, cfg, col } = ctx;
    const actions = [], expected = [];
    const table = k => { const t = cfg(k).table; if (!t) throw Error('Mappez la table ' + k + '.'); return t; };
    const requireColumn = (k, field, types) => {
      const m = col(k, field);
      if (!m || m.isFormula || (types && !types.some(t => t instanceof RegExp ? t.test(m.type) : t === m.type)))
        throw Error(`Mappez un champ ${k}.${field} de données modifiable${types ? ' avec un type compatible' : ''}.`);
      return m;
    };
    const requireRow = (k, id) => {
      const row = (fresh[k] || []).find(r => r.id === id);
      if (!row || ctx.inactive(k, row)) throw Error('Un élément a disparu ou a été archivé : ' + k + ' #' + id + '.');
      return row;
    };
    const code = (k, row) => {
      const value = row[cfg(k).fields?.Code];
      if (!value || (fresh[k] || []).filter(r => String(r[cfg(k).fields?.Code]) === String(value) && r.id !== row.id).length)
        throw Error('Un code unique est nécessaire dans ' + table(k) + ' pour ce lien Texte ; préférez une référence Grist.');
      return value;
    };
    const encode = (source, field, target, rows, list) => {
      const m = requireColumn(source, field, ['Text', /^Ref:/, /^RefList:/]);
      if (/^Ref(List)?:/.test(m.type)) {
        if (m.type.split(':')[1] !== table(target)) throw Error('La référence ' + source + '.' + field + ' pointe vers une autre table.');
        if (m.type.startsWith('Ref:') && rows.length > 1) throw Error('Référence simple : un seul rattachement est autorisé dans ' + source + '.' + field + '.');
        return m.type.startsWith('RefList:') ? ['L', ...rows.map(r => r.id)] : rows[0]?.id || 0;
      }
      return rows.map(r => code(target, r)).join(list ? ', ' : '');
    };
    const nextId = k => Math.max(0, ...(fresh[k] || []).map(r => r.id)) + 1;
    const baseExpected = (k, id, delta, base, extra = []) => {
      const current = requireRow(k, id), before = {};
      for (const name of new Set([...Object.keys(delta), ...extra])) {
        if (!same(current[name], base[name])) throw Error(`La ligne ${table(k)} #${id} a changé. Le brouillon est conservé ; rouvrez l’élément pour comparer.`);
        before[name] = current[name] ?? '';
      }
      expected.push({ kind: k, id, before });
    };
    const primaryId = record?.id ?? nextId(kind);
    const primaryCode = cfg(kind).fields?.Code;
    if (!record && primaryCode && fields[primaryCode] && (fresh[kind] || []).some(row => String(row[primaryCode]) === String(fields[primaryCode])))
      throw Error('Le code de la nouvelle ligne est déjà utilisé. Modifiez ce code dans le formulaire avant de réessayer.');
    if (kind === 'actions') {
      for (const [target, field] of Object.entries(ctx.actionRefFields)) {
        const refs = state.refs.filter(ref => ref.kind === target);
        if (!refs.length) continue;
        const column = requireColumn(kind, field, ['RefList:' + table(target), 'Ref:' + table(target)]);
        const existing = values(Object.hasOwn(fields, column.colId) ? fields[column.colId] : record?.[column.colId]);
        for (const ref of refs) requireRow(target, ref.id);
        const ids = [...new Set([...existing.filter(Boolean).map(Number), ...refs.map(ref => ref.id)])];
        if (column.type.startsWith('Ref:') && ids.length > 1)
          throw Error('Ce champ est une référence simple. Retirez son rattachement actuel avant d’en choisir un autre : ' + field + '.');
        fields[column.colId] = column.type.startsWith('RefList:') ? ['L', ...ids] : ids[0];
      }
    }
    completeHierarchy(kind, record, fields, ctx);
    if (record) baseExpected(kind, primaryId, fields, record);
    actions.push([record ? 'UpdateRecord' : 'AddRecord', table(kind), primaryId, { ...fields }]);
    if (kind === 'actions') return { version: 1, actions, expected, primaryId, newPrimary: !record };
    if (kind === 'points') {
      for (const [target, field] of Object.entries(fieldsByKind))
        if (col('points', field)?.type.startsWith('Ref:') && state.refs.filter(r => r.kind === target).length > 1)
          throw Error('Référence simple : un seul rattachement est autorisé dans points.' + field + '.');
      for (const ref of state.refs) if (!(state.baseRefs || []).some(r => r.kind === ref.kind && r.id === ref.id)) requireRow(ref.kind, ref.id);
      const origin = col('points', 'NoteOrigine');
      if (record && origin && Object.hasOwn(fields, origin.colId) && !same(fields[origin.colId], record[origin.colId])) {
        const targetIds = values(fields[origin.colId]);
        const targetNotes = (fresh.notes || []).filter(row => targetIds.some(v => /^Ref/.test(origin.type) ? Number(v) === row.id : String(v) === String(row[cfg('notes').fields?.Code])));
        if (targetNotes.length !== 1) throw Error('La réunion d’origine du point ne peut pas être résolue.');
        const actionPoint = col('actions', 'PointOrigine');
        for (const action of fresh.actions || []) if (actionPoint && values(action[actionPoint.colId]).some(v =>
          /^Ref/.test(actionPoint.type) ? Number(v) === record.id : String(v) === String(record[cfg('points').fields?.Code]))) {
          const am = requireColumn('actions', 'NoteOrigine');
          const delta = { [am.colId]: encode('actions', 'NoteOrigine', 'notes', targetNotes, false) };
          baseExpected('actions', action.id, delta, action);
          actions.push(['UpdateRecord', table('actions'), action.id, delta]);
        }
      }
      return { version: 1, actions, expected, primaryId, newPrimary: !record };
    }
    if (state.blocks.length && table('points') === table('notes')) throw Error('Réunions et Points doivent utiliser deux tables distinctes.');
    const meeting = record ? requireRow('notes', primaryId) : { id: primaryId, ...fields };
    let pointId = nextId('points');
    const usedCodes = new Set((fresh.points || []).map(row => String(row[cfg('points').fields?.Code])));
    let order = Math.max(0, ...(fresh.points || []).map(row => Number(row[cfg('points').fields?.Ordre]) || 0));
    const forwardsByMeeting = new Map();
    const pointsByUid = new Map(), actionIdsByUid = new Map();
    for (const block of state.blocks) {
      const delta = {}, base = block.base || {};
      const id = block.id ?? pointId++;
      for (const destination of block.forwards || []) {
        if (destination === primaryId) throw Error('Choisissez une autre réunion pour ce renvoi.');
        if (!forwardsByMeeting.has(destination)) forwardsByMeeting.set(destination, new Set());
        forwardsByMeeting.get(destination).add(id);
      }
      const existing = block.id ? requireRow('points', block.id) : null;
      if (existing) {
        const origin = col('points', 'NoteOrigine');
        if (!origin || !values(existing[origin.colId]).some(v => /^Ref/.test(origin.type)
          ? Number(v) === primaryId : String(v) === String(meeting[cfg('notes').fields?.Code])))
          throw Error('Le point a changé de réunion. Le brouillon est conservé ; rouvrez les éléments concernés.');
      }
      const addText = (field, value, required = false) => {
        const m = col('points', field);
        if (existing && same(value, base[m?.colId] ?? '')) return;
        if (!existing && !required && !value && (!m || m.isFormula || m.type !== 'Text')) return;
        const column = requireColumn('points', field, ['Text']);
        delta[column.colId] = value;
      };
      if (!block.title.trim()) throw Error('Donnez un titre à chaque point.');
      addText('Titre', block.title, true);
      addText('Contenu', block.content, true);
      addText('Decision', block.decision);
      for (const [target, field] of Object.entries(fieldsByKind)) {
        const refs = block.refs.filter(r => r.kind === target);
        const baseRefs = (block.baseRefs || []).filter(r => r.kind === target);
        if (existing && same(refs, baseRefs)) continue;
        if (existing && block.lockedRefs?.includes(target)) throw Error('Un rattachement existant n’est pas résolu : ' + field + '.');
        if (!existing && !refs.length) {
          const m = col('points', field);
          // An explicit empty association must not inherit a data-column initial formula.
          if (m && !m.isFormula && (m.type === 'Text' || m.type === 'RefList:' + table(target) || m.type === 'Ref:' + table(target)))
            delta[m.colId] = encode('points', field, target, [], true);
          continue;
        }
        const selected = refs.map(ref => requireRow(target, ref.id));
        const column = requireColumn('points', field, ['Text', /^Ref:/, /^RefList:/]);
        delta[column.colId] = encode('points', field, target, selected, true);
      }
      completeHierarchy('points', existing, delta, ctx);
      if (existing) {
        if (!block.base || !block.baseRefs) throw Error('Le point récupéré ne possède pas son état d’origine. Copiez ses textes avant de rouvrir.');
        if (Object.keys(delta).length) {
          const origin = col('points', 'NoteOrigine');
          if (!origin) throw Error('Mappez Points.NoteOrigine.');
          baseExpected('points', block.id, delta, base, [origin.colId]);
          actions.push(['UpdateRecord', table('points'), block.id, delta]);
        }
      } else {
        const origin = requireColumn('points', 'NoteOrigine');
        delta[origin.colId] = encode('points', 'NoteOrigine', 'notes', [meeting], false);
        const cm = col('points', 'Code');
        if (cm && !cm.isFormula && cm.type === 'Text') {
          let n = 1; while (usedCodes.has('D' + String(n).padStart(3, '0'))) n++;
          const value = 'D' + String(n).padStart(3, '0'); usedCodes.add(value); delta[cm.colId] = value;
        }
        const om = col('points', 'Ordre');
        if (om && !om.isFormula && ['Int', 'Numeric'].includes(om.type)) delta[om.colId] = ++order;
        actions.push(['AddRecord', table('points'), id, delta]);
      }
      pointsByUid.set(block.uid, existing || { id, ...delta });
    }
    if (state.todos?.length) {
      if (['notes', 'points'].some(kind => cfg(kind).table === table('actions')))
        throw Error('Actions, Réunions et Points doivent utiliser des tables distinctes.');
      const title = requireColumn('actions', 'Titre', ['Text']);
      const origin = requireColumn('actions', 'NoteOrigine');
      const comment = col('actions', 'Commentaire'), codeColumn = col('actions', 'Code');
      const codes = new Set((fresh.actions || []).map(row => String(row[codeColumn?.colId])));
      let actionId = nextId('actions'), codeNumber = 1;
      for (const todo of state.todos) {
        const label = todo.title.trim() || todo.body.trim().split('\n')[0].slice(0, 120);
        if (!label) throw Error('Donnez un titre à l’action ou complétez le paragraphe avant d’enregistrer.');
        const delta = { [title.colId]: label, [origin.colId]: encode('actions', 'NoteOrigine', 'notes', [meeting], false) };
        if (todo.pointUid) {
          const point = pointsByUid.get(todo.pointUid);
          if (!point) throw Error('Le point d’origine de l’action est introuvable.');
          const pointColumn = requireColumn('actions', 'PointOrigine');
          delta[pointColumn.colId] = encode('actions', 'PointOrigine', 'points', [point], false);
        }
        if (comment && !comment.isFormula && ['Text', 'Any'].includes(comment.type)) delta[comment.colId] = todo.body;
        if (todo.owner) {
          const team = table('team');
          const owner = requireColumn('actions', 'Responsable', ['Ref:' + team, 'RefList:' + team]);
          if (!ctx.ownerIds?.has(todo.owner)) throw Error('Le responsable choisi n’est plus disponible dans Équipe.');
          delta[owner.colId] = owner.type.startsWith('RefList:') ? ['L', todo.owner] : todo.owner;
        }
        if (todo.date) {
          const timestamp = Date.parse(todo.date + 'T00:00:00Z');
          if (!Number.isFinite(timestamp) || new Date(timestamp).toISOString().slice(0, 10) !== todo.date)
            throw Error('Choisissez une date d’échéance valide.');
          const date = requireColumn('actions', 'DateFin', ['Text', /^Date/]);
          delta[date.colId] = date.type.startsWith('Date') ? timestamp / 1000 : todo.date;
        }
        if (codeColumn && !codeColumn.isFormula && codeColumn.type === 'Text') {
          let value;
          do { value = 'A' + String(codeNumber++).padStart(3, '0'); } while (codes.has(value));
          delta[codeColumn.colId] = value;
        }
        actionIdsByUid.set(todo.id, actionId);
        actions.push(['AddRecord', table('actions'), actionId++, delta]);
      }
    }
    if (forwardsByMeeting.size) {
      const column = requireColumn('notes', 'PointsReportes', ['RefList:' + table('points')]);
      let nextMeetingId = Math.max(nextId('notes'), primaryId + 1);
      const noteCode = col('notes', 'Code');
      const usedNoteCodes = new Set((fresh.notes || []).map(row => String(row[noteCode?.colId])));
      if (noteCode && fields[noteCode.colId]) usedNoteCodes.add(String(fields[noteCode.colId]));
      for (const [id, pointIds] of forwardsByMeeting) {
        if (id < 0) {
          const draft = (state.futureMeetings || []).find(item => item.id === id);
          if (!draft) throw Error('Séance à préparer introuvable dans le brouillon.');
          const instance = requireColumn('notes', 'Instance', [/^Ref(?:List)?:/, 'Choice', 'Text']);
          const isRef = /^Ref/.test(instance.type);
          if (isRef && !ctx.instances?.has(draft.instance)) throw Error('L’instance choisie n’est plus disponible.');
          if (!isRef && (typeof draft.instance !== 'string' || !draft.instance.trim())) throw Error('Choisissez une instance.');
          if (instance.type === 'Choice' && !(JSON.parse(instance.widgetOptions || '{}').choices || []).includes(draft.instance))
            throw Error('L’instance choisie n’est plus disponible.');
          const date = col('notes', 'Date'), status = col('notes', 'Etat');
          const day = value => typeof value === 'number' ? new Date(value * 1000).toISOString().slice(0, 10) : String(value || '').slice(0, 10);
          const iso = draft.date || '';
          if (iso && (!/^\d{4}-\d{2}-\d{2}$/.test(iso) || !Number.isFinite(Date.parse(iso))))
            throw Error('Choisissez une date de réunion valide.');
          const existing = (fresh.notes || []).some(row =>
            row.id !== primaryId && !ctx.inactive('notes', row) &&
            values(row[instance.colId]).includes(draft.instance) && day(row[date?.colId]) === iso &&
            (!row[status?.colId] || (iso ? !['Annulée', 'Tenue'].includes(row[status?.colId]) : row[status?.colId] === 'Brouillon')),
          );
          if (existing)
            throw Error('Une séance existe déjà pour cette instance à cette date. Rouvrez l’éditeur pour la choisir. Le brouillon est conservé.');
          const delta = {
            [instance.colId]: instance.type.startsWith('RefList:') ? ['L', draft.instance] : draft.instance,
            [column.colId]: ['L', ...pointIds],
          };
          const title = col('notes', 'Titre');
          if (title && !title.isFormula) delta[requireColumn('notes', 'Titre', ['Text']).colId] = draft.title;
          if (iso) {
            const m = requireColumn('notes', 'Date', ['Text', /^Date/]);
            delta[m.colId] = m.type.startsWith('Date') ? Date.parse(iso + 'T00:00:00Z') / 1000 : iso;
          }
          if (status && !status.isFormula) {
            const state = iso ? 'Prévue' : 'Brouillon';
            if (status.type === 'Text' || status.type === 'Choice' && (JSON.parse(status.widgetOptions || '{}').choices || []).includes(state))
              delta[status.colId] = state;
          }
          if (noteCode && !noteCode.isFormula && noteCode.type === 'Text') {
            let codeId = nextMeetingId, value;
            do { value = 'N' + String(codeId++).padStart(3, '0'); } while (usedNoteCodes.has(value));
            usedNoteCodes.add(value);
            delta[noteCode.colId] = value;
          }
          actions.push(['AddRecord', table('notes'), nextMeetingId++, delta]);
          continue;
        }
        const destination = requireRow('notes', id);
        const existing = values(destination[column.colId]).map(Number).filter(Boolean);
        if ([...pointIds].every(pointId => existing.includes(pointId))) continue;
        const delta = { [column.colId]: ['L', ...new Set([...existing, ...pointIds])] };
        baseExpected('notes', id, delta, destination);
        actions.push(['UpdateRecord', table('notes'), id, delta]);
      }
    }
    const contentColumn = cfg('notes').fields?.Contenu;
    const primaryFields = actions[0]?.[3];
    if (contentColumn && typeof primaryFields?.[contentColumn] === 'string') {
      primaryFields[contentColumn] = primaryFields[contentColumn].replace(/\[\[(point|action):([^\]]+)\]\]/g, (token, kind, uid) => {
        if (/^\d+$/.test(uid)) return token;
        const id = kind === 'point' ? pointsByUid.get(uid)?.id : actionIdsByUid.get(uid);
        if (!id) throw Error('Le lien vers le point ou l’action préparée est introuvable.');
        return `[[${kind}:${id}]]`;
      });
    }
    return { version: 1, actions, expected, primaryId, newPrimary: !record };
  }
  function inspect(plan, fresh, tableKind) {
    if (!plan || plan.version !== 1 || !Array.isArray(plan.actions) || !Array.isArray(plan.expected)) return 'conflict';
    const rowFor = (table, id) => (fresh[tableKind(table)] || []).find(r => r.id === id);
    const applied = plan.actions.every(([op, table, id, fields]) => {
      const row = rowFor(table, id);
      return row && ['AddRecord', 'UpdateRecord'].includes(op) && Object.entries(fields).every(([name, value]) => same(row[name], value));
    });
    if (applied) return 'committed';
    if (plan.actions.some(([op, table, id]) => op === 'AddRecord' && rowFor(table, id))) return 'conflict';
    const unchanged = plan.expected.every(({ kind, id, before }) => {
      const row = (fresh[kind] || []).find(r => r.id === id);
      return row && Object.entries(before).every(([name, value]) => same(row[name], value));
    });
    return unchanged ? 'retry' : 'conflict';
  }
  return { make, inspect, completeHierarchy, needsHierarchyCompletion };
})();
