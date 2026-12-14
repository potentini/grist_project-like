/* Meeting paragraphs and point associations. All changes remain form drafts. */
window.MeetingMentions = (() => {
  const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const copy = value => structuredClone(value);
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const kinds = ['projects', 'streams', 'tasks'];
  function create(ctx) {
    const { form, content } = ctx;
    if (!content || content.tagName !== 'TEXTAREA' || !ctx.enabled) return null;
    const pointEnabled = ctx.pointEnabled !== false;
    const savedLinks = ctx.kind === 'notes' ? [...content.value.matchAll(/\[\[(point|action):(\d+)\]\]/g)].map(match => match[0]) : [];
    if (savedLinks.length) content.value = content.value.replace(/\[\[(point|action):(\d+)\]\]/g, '').trim();

    const initialBlocks = copy(ctx.blocks || []);
    const initialByUid = new Map(initialBlocks.map(b => [b.uid, b]));
    const blockChanged = b => {
      const initial = initialByUid.get(b.uid);
      return !initial || ['title', 'content', 'decision'].some(f => b[f] !== initial[f]) || !same(b.refs, initial.refs) || !same(b.forwards || [], initial.forwards || []);
    };
    let blocks = copy(initialBlocks), touched = false, pending = null, locked = false, dead = false;
    const inlineMentions = new Map(), futureDrafts = new Map();
    let nextFutureId = -1;
    let pointBaseRefs = copy(ctx.initialRefs || []);
    let timer, trigger = null, active = 0, options = [], proposal = null, composing = false, todoOwnerObserver;
    const listeners = [], observed = new WeakSet(), controlsBeforeLock = new Map();
    const root = document.createElement('section');
    root.className = 'meeting-mentions';
    const hint = document.createElement('p');
    hint.className = 'mention-hint';
    hint.textContent = ctx.kind === 'notes'
      ? pointEnabled ? 'Tapez @ pour rattacher un paragraphe à un projet, un chantier ou une tâche. Les paragraphes rattachés deviennent des points à l’enregistrement. Une ligne vide sépare les paragraphes.' : ''
      : ctx.kind === 'actions' ? 'Tapez @ puis quelques lettres pour rattacher l’action à un projet, un chantier ou une tâche. La mention reste modifiable au clic jusqu’à Enregistrer.'
      : 'Tapez @ dans les échanges pour ajouter un rattachement à ce point, sans créer de nouveau point.';
    if (ctx.kind === 'actions') {
      hint.id = 'actionMentionHelp';
      content.setAttribute('aria-describedby', hint.id);
    }
    if (ctx.forwardSchema) hint.textContent += ctx.future?.instances.length
      ? ' Tapez # pour reporter un point ou préparer une séance à venir.'
      : ' Tapez # pour reporter un point vers une réunion existante.';
    if (ctx.kind === 'notes') hint.textContent += ctx.todo
      ? ' Tapez !todo pour préparer une action. Touchez ou cliquez sur son marqueur pour choisir le responsable et la date de fin.'
      : ' Pour utiliser !todo, mappez les champs Actions.Titre et Actions.NoteOrigine.';
    const notice = document.createElement('p');
    notice.className = 'mention-message'; notice.setAttribute('role', 'status');
    const toolbar = document.createElement('div'); toolbar.className = 'actions';
    const command = document.createElement('button'); command.type = 'button';
    command.textContent = ctx.kind === 'notes' ? 'Transformer le paragraphe en point' : '@ Ajouter un rattachement';
    if (pointEnabled) toolbar.append(command);
    if (ctx.todo) {
      const todoButton = document.createElement('button'); todoButton.type = 'button'; todoButton.textContent = 'Créer une action depuis le paragraphe';
      todoButton.onclick = () => {
        if (locked) return;
        const p = paragraph(content), link = mentionsIn(p.value.slice(p.start, p.end)).find(mention => mention.todo);
        content.focus();
        if (link) {
          content.setSelectionRange(p.start + link.start, p.start + link.start);
          showMenu(content, null, true);
        } else {
          const bounds = lineBounds(p.value, p.caret);
          const text = p.value.slice(bounds.start, bounds.end);
          content.setRangeText((text && !/\s$/.test(text) ? ' ' : '') + '!todo', bounds.end, bounds.end, 'end');
          content.dispatchEvent(new Event('input', { bubbles: true }));
          showMenu(content, null);
        }
      };
      toolbar.append(todoButton);
    }
    const proposalBox = document.createElement('div'); proposalBox.hidden = true;
    proposalBox.className = 'mention-proposal';
    const cards = document.createElement('div'); cards.className = 'mention-blocks';
    const pointChips = document.createElement('div'); pointChips.className = 'mention-chips';
    const recap = document.createElement('div'); recap.className = 'mention-forward-summary'; recap.hidden = true;
    root.append(hint, toolbar, notice, recap, proposalBox, pointChips, cards);
    content.after(root);
    if (ctx.linkedActions) {
      const linked = document.createElement('div');
      linked.className = 'linked-note-actions';
      linked.innerHTML = ctx.linkedActions;
      root.append(linked);
    }
    const expand = document.createElement('button');
    expand.type = 'button'; expand.className = 'expand-note-editor';
    expand.setAttribute('aria-label', 'Agrandir la prise de notes');
    expand.title = 'Agrandir la prise de notes';
    expand.innerHTML = '<svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5M3 3l6 6m12-6-6 6M3 21l6-6m12 6-6-6"/></svg>';
    const editorShell = document.createElement('div');
    editorShell.className = 'note-editor-shell';
    content.before(editorShell);
    editorShell.append(content, expand);
    const placeholder = document.createComment('note editor position');
    let dialog = null;
    expand.onclick = () => {
      if (dialog) return;
      closeMenu();
      const wrapper = editorShell;
      const host = wrapper.parentNode;
      host.insertBefore(placeholder, wrapper);
      dialog = document.createElement('dialog');
      dialog.className = 'expanded-note-editor';
      const header = document.createElement('header');
      const heading = document.createElement('strong'); heading.textContent = 'Prise de notes';
      dialog.setAttribute('aria-label', 'Prise de notes agrandie');
      const close = document.createElement('button'); close.type = 'button'; close.textContent = 'Réduire';
      close.onclick = () => dialog.close();
      const save = document.createElement('button'); save.type = 'button'; save.textContent = 'Enregistrer';
      save.onclick = () => {
        dialog.close();
        form.querySelector('#save')?.click();
      };
      header.append(heading, save);
      if(ctx.detach && !window.NoteWindows?.child) {
        const detach=document.createElement('button');detach.type='button';detach.textContent='Fenêtre autonome';
        detach.onclick=()=>{try{ctx.detach();}catch(e){
          let error=header.querySelector('[role=alert]');if(!error){error=document.createElement('span');error.setAttribute('role','alert');header.append(error);}error.textContent=e.message;
        }};
        header.append(detach);
      }
      header.append(close);
      const body = document.createElement('div'); body.className = 'expanded-note-body';
      dialog.append(header, body);
      form.append(dialog);
      body.append(wrapper, root);
      // Suggestions must belong to the active modal to remain clickable.
      dialog.append(menu);
      dialog.addEventListener('close', () => {
        closeMenu();
        form.append(menu);
        placeholder.replaceWith(wrapper);
        editorShell.after(root);
        dialog.remove(); dialog = null;
        content.focus();
      }, { once: true });
      dialog.showModal();
      content.focus();
    };


    const menu = document.createElement('div');
    menu.className = 'mention-menu'; menu.id = 'mention-menu-' + crypto.randomUUID();
    menu.setAttribute('popover', 'manual'); menu.setAttribute('role', 'listbox');
    menu.setAttribute('aria-label', 'Rattachements proposés'); menu.hidden = true;
    form.append(menu);
    const indexed = ctx.candidates.map(c => ({
      ...c, key: c.kind + ':' + c.id, ancestors: c.ancestors || [], search: norm(c.search), ownSearch: norm(c.ownSearch),
    }));
    const meetingIndex = (ctx.meetings || []).map(meeting => ({ ...meeting, search: norm(meeting.search) }));
    function groupMeetings(meetings) {
      const groups = new Map();
      for (const meeting of meetings) {
        const key = meeting.group || 'meeting:' + meeting.id;
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(meeting);
      }
      return [...groups.values()].flat();
    }
    function orderAttachments(matches, words) {
      const matchingKeys = new Set(matches.map(item => item.key));
      const branchKeys = new Set(matchingKeys);
      const preferred = new Set();
      for (const item of matches) {
        for (const ancestor of item.ancestors) branchKeys.add(ancestor);
        if (words.length && words.every(word => item.ownSearch.includes(word))) {
          preferred.add(item.key);
          for (const ancestor of item.ancestors) preferred.add(ancestor);
        }
      }
      const ordered = indexed.filter(item => branchKeys.has(item.key))
        .sort((a, b) => Number(preferred.has(b.key)) - Number(preferred.has(a.key)));
      const keys = new Set(ordered.map(item => item.key));
      const waiting = new Map(), descendants = new Map(), roots = [];
      for (const item of ordered) {
        const ancestors = item.ancestors.filter(key => keys.has(key));
        if (!ancestors.length) roots.push(item);
        waiting.set(item.key, ancestors.length);
        for (const ancestor of ancestors) {
          if (!descendants.has(ancestor)) descendants.set(ancestor, []);
          descendants.get(ancestor).push(item);
        }
      }
      const result = [];
      function visit(item) {
        if (matchingKeys.has(item.key)) result.push(item);
        // A shared item is shown once, after its ancestors have been visited.
        for (const child of descendants.get(item.key) || []) {
          const remaining = waiting.get(child.key) - 1;
          waiting.set(child.key, remaining);
          if (!remaining) visit(child);
        }
      }
      for (const root of roots) visit(root);
      return result;
    }
    const meetingLabel = id => futureDrafts.get(id)?.label || meetingIndex.find(meeting => meeting.id === id)?.label || 'Réunion #' + id;
    const refLabel = ref => ctx.label(ref) || `${ref.kind} #${ref.id} — non retrouvé`;
    const changed = () => touched ||
      (ctx.kind === 'points' && !same(ctx.readRefs(), ctx.initialRefs));
    function notify() {
      renderForwardSummary();
      form.dispatchEvent(new CustomEvent('notecomposerchange', { bubbles: true }));
    }
    function on(element, name, fn, capture = false) {
      element.addEventListener(name, fn, capture);
      listeners.push(() => element.removeEventListener(name, fn, capture));
    }
    function closeMenu() {
      clearTimeout(timer);
      timer = null;
      todoOwnerObserver?.disconnect();
      todoOwnerObserver = null;
      if (menu.hidePopover && menu.matches(':popover-open')) menu.hidePopover();
      menu.hidden = true;
      if (trigger?.textarea) {
        trigger.textarea.setAttribute('aria-expanded', 'false');
        trigger.textarea.removeAttribute('aria-activedescendant');
      }
      trigger = null;
    }
    function positionMenu() {
      if (!trigger || menu.hidden) return;
      const rect = trigger.textarea.getBoundingClientRect(), vv = window.visualViewport;
      const top = vv?.offsetTop || 0, bottom = top + (vv?.height || innerHeight);
      const width = Math.min(Math.max(rect.width, 240), innerWidth - 16);
      const expanded = window.NoteWindows?.child || dialog?.open && dialog.contains(trigger.textarea);
      const below = bottom - rect.bottom >= Math.min(260, rect.top - top);
      const available = expanded ? bottom - top - 16 : below ? bottom - rect.bottom - 8 : rect.top - top - 8;
      Object.assign(menu.style, { position: 'fixed', inset: 'auto', margin: '0', width: width + 'px',
        left: Math.max(8, Math.min(rect.left, innerWidth - width - 8)) + 'px',
        maxHeight: Math.max(0, Math.min(280, expanded ? available : Math.max(70, available))) + 'px' });
      const height = menu.getBoundingClientRect().height;
      // A tall editor may fill the modal: let suggestions overlap it rather than shrink to a strip.
      menu.style.top = (expanded ? Math.max(top + 8, Math.min(rect.bottom, bottom - height - 8))
        : below ? rect.bottom : Math.max(top + 4, rect.top - height)) + 'px';
    }
    function paragraph(textarea) {
      const value = textarea.value, caret = textarea.selectionStart ?? value.length;
      let start = 0, end = value.length;
      for (const match of value.matchAll(/\n[ \t]*\n/g)) {
        if (match.index + match[0].length <= caret) start = match.index + match[0].length;
        else if (match.index >= caret) { end = match.index; break; }
      }
      return { value, caret, start, end };
    }
    function lineBounds(text, offset) {
      const start = text.slice(0, offset).lastIndexOf('\n') + 1;
      const end = text.indexOf('\n', offset);
      return { start, end: end < 0 ? text.length : end };
    }
    function titleAt(text, offset) {
      const { start, end } = lineBounds(text, offset);
      const line = extract(text.slice(start, end)).text.trim();
      return (line || extract(text).text.trim().split('\n')[0]).slice(0, 120);
    }
    function todoLabel(todo) {
      const owner = todo.owner ? ctx.todo.owners?.find(person => person.id === todo.owner)?.label || 'Responsable indisponible'
        : ctx.todo.ownerDefault ? 'Moi' : '';
      const day = /^\d{4}-\d{2}-\d{2}$/.test(todo.date)
        ? new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(todo.date + 'T00:00:00Z'))
        : '';
      return ['Action', owner, day].filter(Boolean).join(' · ');
    }
    function token(text) {
      const todo = ctx.todo && text.match(/(?:^|[\s().:,;])(!)(todo)$/i);
      if (todo) return todo;
      if (!pointEnabled) return null;
      return text.match(ctx.forwardSchema ? /(?:^|[\s().:,;])([@#])([^@#\n]{0,80})$/ : /(?:^|[\s().:,;])(@)([^@\n]{0,80})$/);
    }
    const searchWords = query => norm(query).split(/\s+/).filter(Boolean);
    const matchesQuery = (candidate, words) => words.every(word => candidate.search.includes(word));
    function mentionsIn(text) {
      if (!inlineMentions.size) return [];
      return [...text.matchAll(/[@#!]\[[^\]\n]+\]/g)].flatMap(match => {
        const mention = inlineMentions.get(match[0]);
        return mention ? [{ ...mention, text: match[0], start: match.index, end: match.index + match[0].length }] : [];
      });
    }
    function mentionText(marker, label, link) {
      const safeLabel = label.replace(/[\]\r\n]/g, ' ').trim() || 'Sans titre';
      let text = marker + '[' + safeLabel + ']';
      const base = text;
      for (let suffix = 2; inlineMentions.has(text) && !same(inlineMentions.get(text), link); suffix++)
        text = base.slice(0, -1) + ' · ' + suffix + ']';
      inlineMentions.set(text, link);
      return text;
    }
    function replaceMention(trigger, text) {
      const { textarea, at, caret } = trigger;
      textarea.setRangeText(text, at, caret, 'end');
      touched = true;
      textarea.dispatchEvent(new Event('input', { bubbles: true }));
      closeMenu();
      textarea.focus();
      notify();
    }
    function showMenu(textarea, block, edit = false) {
      if (locked || dead || composing) return;
      const p = paragraph(textarea);
      if (textarea.selectionEnd !== p.caret) { closeMenu(); return; }
      const current = edit && mentionsIn(p.value).find(mention => p.caret >= mention.start && p.caret <= mention.end);
      const match = current ? null : token(p.value.slice(p.start, p.caret));
      if (!current && !match) { closeMenu(); return; }
      const marker = current ? current.text[0] : match[1];
      const query = current ? '' : match[2];
      if (!current && (query.startsWith('[') || query.includes(']'))) { closeMenu(); return; }
      const at = current ? current.start : p.caret - query.length - 1;
      trigger = { textarea, block, ...p, at, caret: current ? current.end : p.caret, marker, current };
      if (current?.todo) {
        clearTimeout(timer);
        timer = null;
        menu.hidden = false;
        textarea.setAttribute('aria-controls', menu.id);
        textarea.setAttribute('aria-expanded', 'true');
        if (menu.showPopover && !menu.matches(':popover-open')) menu.showPopover();
        editTodo(trigger);
        return;
      }
      const forwarding = marker === '#';
      const todo = marker === '!';
      const today = forwarding ? ctx.today() : '';
      const source = forwarding
        ? [...meetingIndex, ...[...futureDrafts.values()].map(item => ({
          ...item, group: 'instance:' + JSON.stringify([item.instance]), instance: item.title,
          search: norm(item.label + ' ' + item.date),
        }))]
          .filter(item => /^\d{4}-\d{2}-\d{2}$/.test(item.date) && item.date >= today)
        : todo ? [] : indexed;
      const whole = block || ctx.kind === "actions";
      const scopeStart = whole ? 0 : p.start;
      const scopeEnd = whole ? p.value.length : p.end;
      const occupied = mentionsIn(p.value.slice(scopeStart, scopeEnd)).filter(mention => mention.start + scopeStart !== current?.start);
      const words = searchWords(query);
      const matching = source.filter(candidate => candidate.suggestible !== false && matchesQuery(candidate, words) &&
        (!forwarding || ctx.canForward(candidate.id, block) && !block?.forwards?.includes(candidate.id) &&
          !occupied.some(mention => mention.destination === candidate.id)));
      const matches = forwarding ? groupMeetings(matching) : orderAttachments(matching, words);
      options = matches.slice(0, 12).map(candidate => {
        if (forwarding) return { destination: candidate, label: candidate.label, path: candidate.path };
        const full = linkFull(candidate, block, occupied);
        const allowed = ctx.canLink(candidate.kind, block);
        return { candidate, ref: {kind: candidate.kind, id: candidate.id}, label: candidate.label,
          disabled: !allowed || full, path: candidate.path, dates: candidate.dates,
          reason: full ? 'Référence simple : retirez le rattachement actuel avant d’en choisir un autre.' : !allowed ? ctx.linkHint?.(candidate.kind) : '' };
      });
      if (todo) {
        options.push({ todo: true, label: 'Créer une action' });
      } else if (current) options.unshift({ remove: true, label: 'Retirer cette mention' }, { search: true, label: 'Rechercher un autre choix…' });
      else if (!forwarding && ctx.kind !== 'actions') options.push({ ref: null, label: ctx.kind === 'notes' && !block
        ? 'Créer un point sans rattachement' : 'Ne pas ajouter de rattachement' });
      if (forwarding && ctx.future?.instances.length)
        options.unshift({ future: true, label: 'Instance à venir…' });
      menu.setAttribute('role', 'listbox');
      menu.setAttribute('aria-label', todo ? 'Action depuis les notes' : forwarding ? 'Réunions destinataires' : 'Rattachements proposés');
      active = options.findIndex(o => !o.disabled);
      menu.replaceChildren();
      let group, groupKey;
      options.forEach((option, index) => {
        const destination = option.destination;
        if (destination?.group !== groupKey) {
          groupKey = destination?.group;
          group = null;
          if (groupKey) {
            group = document.createElement('div');
            group.setAttribute('role', 'group');
            group.setAttribute('aria-label', destination.instance);
            const heading = document.createElement('div');
            heading.className = 'mention-group-heading';
            heading.setAttribute('aria-hidden', 'true');
            heading.textContent = destination.instance;
            group.append(heading);
            menu.append(group);
          }
        }
        const button = document.createElement('button'); button.type = 'button';
        button.id = menu.id + '-' + index; button.setAttribute('role', 'option');
        button.setAttribute('aria-selected', String(index === active)); button.disabled = !!option.disabled;
        const title = document.createElement('span'); title.textContent = option.label;
        const path = document.createElement('small');
        const mappingHint = ctx.kind === 'actions'
          ? 'Vérifiez le mapping du rattachement dans Actions.'
          : 'Rattachement non modifiable : vérifier le mapping du point.';
        path.textContent = option.disabled ? option.reason || mappingHint : option.path || '';
        button.append(title, path);
        if (option.dates) {
          const dates = document.createElement('small');
          dates.textContent = option.dates;
          button.append(dates);
        }
        button.onclick = () => choose(index);
        (group || menu).append(button);
      });
      const count = document.createElement('p'); count.className = 'mention-hint';
      count.textContent = matches.length > 12 ? `${matches.length} résultats — précisez la recherche.`
        : matches.length ? `${matches.length} résultat(s)` : options.some(option => option.future) ? 'Aucune séance trouvée.' : 'Aucun élément trouvé.';
      if (!todo) menu.append(count);
      else if (!options.length) { count.textContent = 'Aucune action proposée.'; menu.append(count); }
      menu.hidden = false;
      textarea.setAttribute('aria-controls', menu.id); textarea.setAttribute('aria-expanded', 'true');
      if (active >= 0) textarea.setAttribute('aria-activedescendant', menu.id + '-' + active);
      else textarea.removeAttribute('aria-activedescendant');
      if (menu.showPopover && !menu.matches(':popover-open')) menu.showPopover();
      positionMenu();
    }
    function linkFull(ref, block, occupied) {
      const base = block ? block.refs : ctx.kind === 'points' ? ctx.readRefs() : ctx.occupiedRefs?.() || [];
      const refs = [...base, ...occupied.filter(mention => mention.ref).map(mention => mention.ref)];
      return !refs.some(r => r.kind === ref.kind && r.id === ref.id) &&
        refs.filter(r => r.kind === ref.kind).length >= (ctx.linkLimit?.(ref.kind) ?? Infinity);
    }
    function futureChooser(t) {
      const current = t.current?.destination;
      const occupied = mentionsIn(t.value.slice(t.block ? 0 : t.start, t.block ? t.value.length : t.end))
        .filter(mention => mention.start + (t.block ? 0 : t.start) !== t.current?.start);
      const query = t.current ? '' : t.value.slice(t.at + 1, t.caret);
      const panel = document.createElement('div');
      panel.className = 'mention-future';
      const instanceLabel = document.createElement('label');
      instanceLabel.textContent = 'Instance';
      const select = document.createElement('select');
      select.setAttribute('aria-label', 'Instance');
      select.append(new Option('Choisir une instance…', ''));
      for (const [index, instance] of ctx.future.instances.entries()) select.append(new Option(instance.label, String(index)));
      const suggested = ctx.future.instances.map((item, index) => ({ index, label: norm(item.label) }))
        .filter(item => query.trim() && item.label.includes(norm(query.trim())));
      const prior = ctx.future.instances.findIndex(item => item.value === futureDrafts.get(current)?.instance);
      if (prior >= 0) select.value = String(prior);
      else if (suggested.length === 1) select.value = String(suggested[0].index);
      instanceLabel.append(select);
      const choices = document.createElement('div');
      const dateLabel = document.createElement('label'); dateLabel.textContent = 'Date de la séance (facultative)';
      const date = document.createElement('input'); date.type = 'date'; date.min = ctx.today();
      dateLabel.append(date);
      const creation = document.createElement('div'); creation.hidden = true;
      const create = document.createElement('button'); create.type = 'button'; create.textContent = 'Préparer la séance';
      if (ctx.future.canSetDate) creation.append(dateLabel);
      creation.append(create);
      const feedback = document.createElement('p'); feedback.className = 'mention-hint'; feedback.setAttribute('role', 'status');
      const cancel = document.createElement('button'); cancel.type = 'button'; cancel.textContent = 'Annuler';
      panel.append(instanceLabel, choices, creation, feedback, cancel);
      const back = () => { closeMenu(); t.textarea.focus(); };
      cancel.onclick = back;
      panel.onkeydown = event => {
        if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); back(); }
        if (event.key === 'Enter' && event.target === date) { event.preventDefault(); create.click(); }
      };
      function stage(destination) {
        if (t.textarea.value !== t.value) { back(); return; }
        replaceMention(t, mentionText('#', destination.label, { destination: destination.id }) +
          (!t.current && !/^[\s.,;:!?)]/.test(t.value.slice(t.caret)) ? ' ' : ''));
      }
      function draw() {
        choices.replaceChildren();
        creation.hidden = true;
        date.value = '';
        feedback.textContent = '';
        if (!select.value) return;
        const instance = ctx.future.instances[Number(select.value)];
        const candidates = [
          ...ctx.future.sessions(instance.value),
          ...[...futureDrafts.values()].filter(item => item.instance === instance.value),
        ];
        const sessions = candidates.filter(item => ctx.canForward(item.id, t.block) && !t.block?.forwards?.includes(item.id) &&
          !occupied.some(mention => mention.destination === item.id));
        for (const session of sessions) {
          const button = document.createElement('button'); button.type = 'button';
          button.textContent = (session.date && session.id > 0 ? session.date.split('-').reverse().join('/') + ' · ' : '') +
            session.label + (!session.date && session.id > 0 ? ' · Brouillon' : '');
          button.onclick = () => stage(session);
          choices.append(button);
        }
        const add = document.createElement('button'); add.type = 'button'; add.textContent = 'Préparer une nouvelle séance…';
        add.onclick = () => { creation.hidden = false; (ctx.future.canSetDate ? date : create).focus(); positionMenu(); };
        choices.append(add);
        create.onclick = () => {
          if (!date.reportValidity()) return;
          const sameSession = candidates.filter(item => (item.date || '') === date.value);
          if (sameSession.length === 1 && sameSession[0].id < 0 && sessions.includes(sameSession[0])) { stage(sameSession[0]); return; }
          if (sameSession.length) {
            feedback.textContent = 'Une séance correspond déjà à ce choix. Sélectionnez-la dans la liste.';
            return;
          }
          const draft = { id: nextFutureId--, instance: instance.value, date: date.value,
            title: instance.label, label: instance.label + ' — ' + (date.value ? date.value.split('-').reverse().join('/') : 'à planifier') };
          futureDrafts.set(draft.id, draft);
          stage(draft);
        };
        positionMenu();
      }
      select.onchange = draw;
      menu.replaceChildren(panel);
      menu.setAttribute('role', 'dialog');
      menu.setAttribute('aria-label', 'Instance à venir');
      t.textarea.removeAttribute('aria-activedescendant');
      draw();
      select.focus();
    }
    function editTodo(t) {
      todoOwnerObserver?.disconnect();
      todoOwnerObserver = null;
      const todo = t.current.todo;
      const panel = document.createElement('div'); panel.className = 'mention-future mention-todo';
      const field = (label, control) => {
        const wrapper = document.createElement('label'); wrapper.textContent = label;
        wrapper.append(control); panel.append(wrapper);
      };
      const title = document.createElement('input'); title.type = 'text';
      const currentTitle = todo.autoTitle ? titleAt(t.value.slice(t.start, t.end), t.at - t.start) : todo.title;
      title.value = currentTitle;
      field('Titre de l’action', title);
      const owner = document.createElement('select');
      const defaultOwner = ctx.todo.ownerDefault ? 'Moi (compte Grist)' : 'Valeur par défaut Grist';
      if (ctx.todo.owners) {
        owner.add(new Option(defaultOwner, ''));
        for (const person of ctx.todo.owners) owner.add(new Option(person.label, person.id));
        if (todo.owner && !ctx.todo.owners.some(person => person.id === todo.owner)) owner.add(new Option('Responsable indisponible', todo.owner));
        owner.value = todo.owner || '';
        field('Responsable', owner);
      }
      const date = document.createElement('input'); date.type = 'date'; date.value = todo.date;
      if (ctx.todo.date) {
        field('Date de fin', date);
        const dates = document.createElement('div'); dates.className = 'mention-todo-buttons';
        for (const [label, offset] of [['Aujourd’hui', 0], ['Demain', 1], ['Dans une semaine', 7]]) {
          const button = document.createElement('button'); button.type = 'button'; button.textContent = label;
          button.onclick = () => {
            const day = new Date(ctx.today() + 'T00:00:00Z');
            day.setUTCDate(day.getUTCDate() + offset);
            date.value = day.toISOString().slice(0, 10);
          };
          dates.append(button);
        }
        panel.append(dates);
      }
      const apply = document.createElement('button'); apply.type = 'button'; apply.textContent = 'Appliquer au brouillon';
      const cancel = document.createElement('button'); cancel.type = 'button'; cancel.textContent = 'Annuler';
      const remove = document.createElement('button'); remove.type = 'button'; remove.textContent = 'Retirer cette mention';
      const close = () => { closeMenu(); t.textarea.focus(); };
      cancel.onclick = close;
      remove.onclick = () => { if (t.textarea.value === t.value) replaceMention(t, ''); else close(); };
      apply.onclick = () => {
        if (t.textarea.value !== t.value) { close(); return; }
        if (!date.reportValidity()) return;
        const link = inlineMentions.get(t.current.text);
        const newTitle = title.value.trim();
        Object.assign(link.todo, { title: newTitle, autoTitle: !newTitle || !!todo.autoTitle && newTitle === currentTitle,
          owner: ctx.todo.owners ? Number(owner.value) || null : todo.owner, date: ctx.todo.date ? date.value : todo.date });
        replaceMention(t, mentionText('!', todoLabel(link.todo), link));
      };
      panel.onkeydown = event => {
        if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); close(); }
        if (event.key === 'Enter' && (event.target === title || event.target === date)) { event.preventDefault(); apply.click(); }
      };
      const actions = document.createElement('div'); actions.className = 'mention-todo-buttons';
      actions.append(apply, cancel, remove);
      panel.append(actions);
      menu.replaceChildren(panel); menu.setAttribute('role', 'dialog'); menu.setAttribute('aria-label', 'Modifier l’action');
      if (ctx.todo.owners && ctx.searchableSelect)
        todoOwnerObserver = ctx.searchableSelect(owner, { label: 'Responsable', listId: menu.id + '-owner', emptyLabel: defaultOwner });
      t.textarea.removeAttribute('aria-activedescendant');
      positionMenu(); title.focus();
    }
    function choose(index) {
      const option = options[index];
      if (locked || !trigger || !option || option.disabled) return;
      let t = trigger;
      if (option.future) { futureChooser(t); return; }
      if (option.todo) {
        const p = paragraph(t.textarea);
        if (p.value !== t.value || !t.current && p.caret !== t.caret) { showMenu(t.textarea, t.block, !!t.current); return; }
        const clean = t.value.slice(t.start, t.at) + t.value.slice(t.caret, t.end);
        const todo = { id: crypto.randomUUID(), title: titleAt(clean, t.at - t.start), autoTitle: true, owner: null, date: '' };
        replaceMention(t, mentionText('!', todoLabel(todo), { todo }) + (!/^[\s.,;:!?)]/.test(t.value.slice(t.caret)) ? ' ' : ''));
        return;
      }
      const { ref, destination, candidate } = option;
      if (t.current && t.textarea.value !== t.value) { showMenu(t.textarea, t.block, true); return; }
      if (option.remove || option.search) {
        replaceMention(t, option.search ? t.marker : '');
        if (option.search) showMenu(t.textarea, t.block);
        return;
      }
      const p = paragraph(t.textarea);
      if (!t.current && (p.value !== t.value || p.caret !== t.caret)) {
        const match = token(p.value.slice(p.start, p.caret));
        if (!match || match[1] !== t.marker || (candidate || destination) && !matchesQuery(candidate || destination, searchWords(match[2]))) {
          showMenu(t.textarea, t.block); return;
        }
        t = { ...t, ...p, at: p.caret - match[2].length - 1 };
      }
      if (ref && !t.current) {
        const scope = t.block || ctx.kind === "actions" ? t.value : t.value.slice(t.start, t.end);
        if (linkFull(ref, t.block, mentionsIn(scope))) { showMenu(t.textarea, t.block); return; }
      }
      if (['notes', 'actions'].includes(ctx.kind) && (ref || destination)) {
        const label = destination?.label || refLabel(ref);
        const link = destination ? { destination: destination.id } : { ref };
        const text = mentionText(t.marker, label, link);
        replaceMention(t, text + (!t.current && !/^[\s.,;:!?)]/.test(t.value.slice(t.caret)) ? ' ' : ''));
        return;
      }
      closeMenu();
      const clean = t.value.slice(0, t.at) + t.value.slice(t.caret);
      if (ctx.kind === 'notes' && !t.block) {
        propose({ ...t, cleanParagraph: t.value.slice(t.start, t.at) + t.value.slice(t.caret, t.end), ref });
        return;
      }
      t.textarea.value = clean;
      if (t.block) {
        t.block.content = clean;
        if (ref && !t.block.refs.some(r => r.kind === ref.kind && r.id === ref.id)) t.block.refs.push(ref);
        renderBlocks();
      } else {
        if (ref && !ctx.readRefs().some(r => r.kind === ref.kind && r.id === ref.id)) ctx.writeRefs([...ctx.readRefs(), ref]);
        renderPointChips();
      }
      touched = true;
      t.textarea.dispatchEvent(new Event('input', { bubbles: true }));
      notify();
      const next = t.block ? blockTextarea(t.block.uid) : t.textarea;
      next?.focus(); next?.setSelectionRange(t.at, t.at);
    }
    function blockTextarea(uid) {
      return [...cards.children].find(box => box.dataset.blockUid === uid)?.querySelector('[data-block-field="content"]');
    }
    function propose(p) {
      proposal = p;
      proposalBox.replaceChildren(); proposalBox.hidden = false;
      const h = document.createElement('h4'); h.textContent = 'Créer un point à partir de ce paragraphe ?';
      const preview = document.createElement('p'); preview.className = 'mention-paragraph'; preview.textContent = p.cleanParagraph;
      const label = document.createElement('label'); label.textContent = 'Titre du point';
      const title = document.createElement('input'); title.type = 'text';
      title.value = titleAt(p.cleanParagraph, (p.at ?? p.caret) - p.start) || (p.ref ? refLabel(p.ref) : 'Nouveau point');
      label.append(title);
      const target = document.createElement('p');
      target.textContent = p.ref ? refLabel(p.ref) : 'Sans rattachement au suivi — lié à cette réunion';
      const yes = document.createElement('button'), no = document.createElement('button'); yes.type = no.type = 'button';
      yes.textContent = 'Créer le point (brouillon)'; no.textContent = 'Garder en notes générales';
      yes.onclick = () => {
        if (locked) return;
        if (content.value !== p.value) { notice.textContent = 'Les notes ont changé. Recommencez la transformation de ce paragraphe.'; return; }
        if (!title.value.trim()) { title.focus(); notice.textContent = 'Donnez un titre au point.'; return; }
        blocks.push({ uid: crypto.randomUUID(), id: null, title: title.value, content: p.cleanParagraph, decision: '',
          refs: p.ref ? [p.ref] : [], base: null, lockedRefs: [] });
        content.value = p.value.slice(0, p.start) + p.value.slice(p.end);
        proposal = null; proposalBox.hidden = true; touched = true;
        renderBlocks(); content.dispatchEvent(new Event('input', { bubbles: true })); notify();
        notice.textContent = 'Point préparé : seul Enregistrer le créera dans Grist.';
        const textarea = cards.lastElementChild?.querySelector('textarea');
        textarea?.focus(); textarea?.setSelectionRange(textarea.value.length, textarea.value.length);
      };
      no.onclick = () => { if (!locked) { proposal = null; proposalBox.hidden = true; content.focus(); } };
      proposalBox.append(h, preview, label, target, yes, no);
      title.focus(); title.select();
    }
    function renderChips(container, refs, remove, block) {
      container.replaceChildren();
      if (!refs.length) {
        const span = document.createElement('span'); span.className = 'mention-hint';
        span.textContent = 'Sans rattachement explicite au suivi — le lien à la réunion est conservé.'; container.append(span);
      }
      refs.forEach((ref, i) => {
        const button = document.createElement('button'); button.type = 'button';
        button.textContent = refLabel(ref) + ' ×'; button.setAttribute('aria-label', 'Retirer le rattachement ' + refLabel(ref));
        button.disabled = !ctx.canLink(ref.kind, block);
        button.onclick = () => { if (!locked) { remove(i); touched = true; notify(); } };
        container.append(button);
      });
    }
    function renderPointChips() {
      if (ctx.kind !== 'points') return;
      renderChips(pointChips, ctx.readRefs(), i => {
        const refs = ctx.readRefs(); refs.splice(i, 1); ctx.writeRefs(refs); renderPointChips();
      });
    }
    function startMention(textarea, block) {
      textarea.focus();
      const at = textarea.selectionStart ?? textarea.value.length;
      textarea.setRangeText((at && !/\s/.test(textarea.value[at - 1]) ? ' ' : '') + '@', at, textarea.selectionEnd ?? at, 'end');
      textarea.dispatchEvent(new Event('input', { bubbles: true }));
      showMenu(textarea, block);
    }
    function renderBlocks() {
      cards.replaceChildren();
      if (ctx.kind !== 'notes') return;
      if (blocks.length) { const h = document.createElement('h3'); h.textContent = 'Points de discussion'; cards.append(h); }
      for (const block of blocks) {
        const box = document.createElement('section'); box.className = 'mention-block'; box.dataset.blockUid = block.uid;
        const caption = document.createElement('p'); caption.className = 'mention-hint';
        caption.textContent = block.id ? 'Point enregistré' : 'Nouveau point · brouillon';
        box.append(caption);
        for (const [property, field, label] of [['title', 'Titre', 'Titre du point'], ['content', 'Contenu', 'Échanges du point'], ['decision', 'Decision', 'Décision du point']]) {
          if (!ctx.hasField(field) && property === 'decision') continue;
          const wrapper = document.createElement('label'); wrapper.textContent = label;
          const control = document.createElement(property === 'title' ? 'input' : 'textarea');
          control.value = block[property]; control.dataset.blockField = property;
          control.readOnly = !ctx.writable(field);
          control.addEventListener('input', () => { block[property] = control.value; touched = true; notify(); });
          wrapper.append(control); box.append(wrapper);
          if (property === 'content' && !control.readOnly) attach(control, block);
        }
        const chips = document.createElement('div'); chips.className = 'mention-chips';
        renderChips(chips, block.refs, i => { block.refs.splice(i, 1); renderBlocks(); blockTextarea(block.uid)?.focus(); }, block);
        box.append(chips);
        if (block.forwards?.length) {
          const forwards = document.createElement('div');
          forwards.className = 'mention-chips';
          for (const id of block.forwards) {
            const button = document.createElement('button');
            button.type = 'button';
            button.textContent = 'Renvoi à enregistrer · ' + meetingLabel(id) + ' ×';
            button.setAttribute('aria-label', 'Retirer le renvoi vers ' + meetingLabel(id));
            button.onclick = () => {
              block.forwards = block.forwards.filter(other => other !== id);
              touched = true;
              renderBlocks();
              blockTextarea(block.uid)?.focus();
              notify();
            };
            forwards.append(button);
          }
          box.append(forwards);
        }
        const add = document.createElement('button'); add.type = 'button'; add.textContent = '@ Ajouter un rattachement';
        add.disabled = !ctx.writable('Contenu');
        add.onclick = () => {
          const textarea = box.querySelector('[data-block-field="content"]');
          textarea.focus(); textarea.setSelectionRange(textarea.value.length, textarea.value.length);
          startMention(textarea, block);
        };
        box.append(add);
        if (!block.id) {
          const revert = document.createElement('button'); revert.type = 'button'; revert.textContent = 'Remettre dans les notes générales';
          revert.onclick = () => {
            if (locked) return;
            const text = [block.title, block.content, block.decision ? 'Décision : ' + block.decision : '',
              block.refs.length ? 'Rattachements : ' + block.refs.map(refLabel).join(' ; ') : ''].filter(Boolean).join('\n');
            content.value += (content.value.trim() ? '\n\n' : '') + text;
            blocks = blocks.filter(b => b.uid !== block.uid); touched = true;
            renderBlocks(); content.dispatchEvent(new Event('input', { bubbles: true })); notify();
          };
          box.append(revert);
        }
        cards.append(box);
      }
    }
    function attach(textarea, block) {
      if (observed.has(textarea)) return;
      observed.add(textarea);
      textarea.setAttribute('aria-autocomplete', 'list');
      textarea.setAttribute('aria-expanded', 'false');
      textarea.addEventListener('input', e => {
        if (e.isComposing || composing) return;
        if (textarea === content) renderForwardSummary();
        clearTimeout(timer); timer = setTimeout(() => { timer = null; showMenu(textarea, block); }, 120);
      });
      textarea.addEventListener('compositionstart', () => { composing = true; closeMenu(); });
      textarea.addEventListener('compositionend', () => { composing = false; showMenu(textarea, block); });
      textarea.addEventListener('keydown', e => {
        if (e.isComposing) return;
        if (e.key === 'Escape' && (!menu.hidden || timer) && token(textarea.value.slice(0, textarea.selectionStart))) {
          e.preventDefault(); e.stopPropagation(); closeMenu(); return;
        }
        if (timer && ['Enter', 'ArrowDown', 'ArrowUp'].includes(e.key)) {
          clearTimeout(timer);
          timer = null;
          showMenu(textarea, block);
        }
        if (menu.hidden || trigger?.textarea !== textarea || active < 0) return;
        if (['ArrowDown', 'ArrowUp', 'Enter', 'Escape'].includes(e.key)) {
          e.preventDefault(); e.stopPropagation();
          if (e.key === 'Escape') { closeMenu(); return; }
          if (e.key === 'Enter') { choose(active); return; }
          const direction = e.key === 'ArrowDown' ? 1 : -1;
          for (let i = 0; i < options.length; i++) {
            active = (active + direction + options.length) % options.length;
            if (!options[active].disabled) break;
          }
          [...menu.querySelectorAll('[role="option"]')].forEach((b, i) => b.setAttribute('aria-selected', String(i === active)));
          textarea.setAttribute('aria-activedescendant', menu.id + '-' + active);
          menu.querySelectorAll('[role="option"]')[active]?.scrollIntoView({ block: 'nearest' });
        } else if (e.key === 'Tab') closeMenu();
      });
      textarea.addEventListener('click', () => { if (!locked) showMenu(textarea, block, true); });
    }
    command.onclick = () => {
      if (locked) return;
      const p = paragraph(content);
      if (ctx.kind === 'notes') propose({ ...p, cleanParagraph: p.value.slice(p.start, p.end), ref: null });
      else startMention(content, null);
    };
    on(document, 'pointerdown', e => { if (!menu.contains(e.target) && e.target !== trigger?.textarea) closeMenu(); }, true);
    on(menu, 'pointerdown', e => { if (e.pointerType === 'mouse' && menu.getAttribute('role') === 'listbox') e.preventDefault(); });
    on(window, 'resize', positionMenu);
    on(document, 'scroll', positionMenu, true);
    if (window.visualViewport) { on(window.visualViewport, 'resize', positionMenu); on(window.visualViewport, 'scroll', positionMenu); }
    on(form, 'change', () => { renderPointChips(); notify(); });
    attach(content, null); renderBlocks(); renderPointChips();
    function extract(text) {
      const mentions = mentionsIn(text);
      let clean = '', cursor = 0;
      for (const mention of mentions) {
        clean += text.slice(cursor, mention.start);
        if (mention.end === text.length || text[mention.end] === '\n') clean = clean.replace(/[ \t]+$/, '');
        // Remove the second separator space when a mention sits between words.
        cursor = mention.end + Number(/[ \t]$/.test(clean) && text[mention.end] === ' ');
      }
      return { mentions, text: clean + text.slice(cursor) };
    }
    function applyMentions(block, mentions) {
      const refs = [...block.refs], forwards = [...(block.forwards || [])];
      for (const mention of mentions) {
        if (mention.ref && !refs.some(ref => same(ref, mention.ref))) refs.push(mention.ref);
        if (mention.destination && !forwards.includes(mention.destination)) forwards.push(mention.destination);
      }
      return { ...block, refs, ...(forwards.length ? { forwards } : {}) };
    }
    function materialize() {
      const todos = new Map();
      const addTodos = (raw, parsed, pointUid = null) => {
        for (const { todo, start } of parsed.mentions) if (todo && !todos.has(todo.id))
          todos.set(todo.id, { ...todo, title: todo.autoTitle ? titleAt(raw, start) : todo.title, body: parsed.text.trim(), pointUid });
      };
      const preparedBlocks = blocks.map(block => {
        const parsed = extract(block.content);
        if (parsed.mentions.some(mention => mention.todo))
          for (const part of block.content.split(/\n[ \t]*\n(?:[ \t]*\n)*/)) addTodos(part, extract(part), block.uid);
        return parsed.mentions.length ? applyMentions({ ...block, content: parsed.text.trim() }, parsed.mentions) : block;
      });
      const parts = content.value.split(/(\n[ \t]*\n(?:[ \t]*\n)*)/);
      const remaining = [];
      for (let i = 0; i < parts.length; i += 2) {
        const parsed = extract(parts[i]);
        if (!parsed.mentions.length) { remaining.push({ i, value: parts[i] }); continue; }
        const text = parsed.text.trim();
        const point = parsed.mentions.find(mention => mention.ref || mention.destination);
        const uid = 'inline:' + i;
        addTodos(parts[i], parsed, point ? uid : null);
        remaining.push({ i, value: point ? `[[point:${uid}]]` : parsed.text });
        if (point) preparedBlocks.push(applyMentions({
          uid, id: null, title: titleAt(parts[i], point.start) || 'Nouveau point',
          content: text, decision: '', refs: [], base: null, lockedRefs: [],
        }, parsed.mentions));
      }
      // Keep the original divider between paragraphs retained in the general notes.
      const general = remaining.map((part, index) => (index ? parts[part.i - 1] : '') + part.value).join('');
      return { preparedBlocks, general, todos: [...todos.values()] };
    }
    function renderForwardSummary() {
      if (!ctx.forwardSchema) return;
      const prepared = (inlineMentions.size ? materialize().preparedBlocks : blocks)
        .filter(block => block.forwards?.length);
      recap.hidden = !prepared.length;
      recap.replaceChildren();
      if (!prepared.length) return;
      const heading = document.createElement('strong'); heading.textContent = 'Renvois à enregistrer';
      const access = document.createElement('p');
      access.textContent = 'Si les restrictions du suivi sont actives, le propriétaire enregistre le renvoi. Les participants de la séance destinataire auront accès au point et à ses actions.';
      recap.append(heading, access);
      for (const block of prepared) {
        const item = document.createElement('div');
        const text = document.createElement('span');
        const linkStatus = block.lockedRefs?.length ? 'Rattachement à vérifier · ' :
          block.refs.length ? '' : 'Sans rattachement direct · ';
        text.textContent = block.title + ' · ' + linkStatus + 'Reporté vers ' + block.forwards.map(meetingLabel).join(', ');
        item.append(text);
        if (!block.refs.length) {
          const button = document.createElement('button'); button.type = 'button'; button.textContent = 'Ajouter un rattachement';
          button.onclick = () => {
            const original = blocks.find(entry => entry.uid === block.uid);
            const textarea = original ? blockTextarea(original.uid) : content;
            if (!textarea || textarea.readOnly) return;
            const index = Number(block.uid.split(':')[1]);
            const offset = original ? textarea.value.length :
              textarea.value.split(/(\n[ \t]*\n(?:[ \t]*\n)*)/).slice(0, index + 1).join('').length;
            textarea.focus(); textarea.setSelectionRange(offset, offset);
            startMention(textarea, original || null);
          };
          item.append(button);
        }
        recap.append(item);
      }
    }
    function forwardState(entries = blocks, includeInline = true) {
      const destinations = [
        ...entries.flatMap(block => block.forwards || []),
        ...(includeInline ? [...inlineMentions.values()].map(mention => mention.destination) : []),
      ];
      const futureMeetings = [...new Set(destinations)].filter(id => futureDrafts.has(id)).map(id => futureDrafts.get(id));
      return destinations.some(Boolean)
        ? { forwardSchema: ctx.forwardSchema, ...(futureMeetings.length ? { futureSchema: ctx.future.schema, futureMeetings: copy(futureMeetings) } : {}) }
        : {};
    }
    function snapshot() {
      if (ctx.kind === 'actions') {
        const { text, mentions } = extract(content.value);
        const { refs } = applyMentions({ refs: [] }, mentions);
        return { general: text, state: { version: 1, schema: ctx.schema, refs, pending: copy(pending) } };
      }
      const { preparedBlocks, general, todos } = inlineMentions.size ? materialize() : { preparedBlocks: blocks, general: content.value };
      const state = { version: 1, schema: ctx.schema, blocks: copy(preparedBlocks), refs: ctx.kind === 'points' ? ctx.readRefs() : [], baseRefs: copy(pointBaseRefs), touched, pending: copy(pending), ...forwardState(preparedBlocks, false),
        ...(todos?.length ? { todoSchema: ctx.todo.schema, todos } : {}) };
      const links = ctx.kind === 'notes' ? [...savedLinks,
        ...preparedBlocks.map(block => `[[point:${block.id || block.uid}]]`),
        ...(todos || []).map(todo => `[[action:${todo.id}]]`)] : [];
      return { state, general: [general, ...[...new Set(links)].filter(link => !general.includes(link))].filter(Boolean).join('\n\n') };
    }
    function compatible(state) {
      const future = state?.futureMeetings;
      if (future !== undefined && (!ctx.future || state.futureSchema !== ctx.future.schema ||
          !Array.isArray(future) || !future.every(draft => Number.isInteger(draft?.id) && draft.id < 0 &&
          ['string', 'number'].includes(typeof draft.instance) && typeof draft.date === 'string' &&
          typeof draft.label === 'string' && typeof draft.title === 'string'))) return false;
      const validDestination = id => Number.isInteger(id) && (id > 0 || future?.some(draft => draft.id === id));
      const validTodo = todo => !!ctx.todo && state.todoSchema === ctx.todo.schema && typeof todo.id === 'string' &&
        typeof todo.title === 'string' && typeof todo.date === 'string' && (todo.autoTitle === undefined || typeof todo.autoTitle === 'boolean') && (todo.owner === null || Number.isInteger(todo.owner) && todo.owner > 0);
      return !!state && state.version === 1 && state.schema === ctx.schema && Array.isArray(state.blocks) &&
        (state.inlineMentions === undefined || Array.isArray(state.inlineMentions) && state.inlineMentions.every(entry =>
          Array.isArray(entry) && typeof entry[0] === 'string' && entry[1] &&
          (entry[1].todo ? validTodo(entry[1].todo) : entry[1].ref ? validRefs([entry[1].ref]) : validDestination(entry[1].destination) &&
            !!ctx.forwardSchema && state.forwardSchema === ctx.forwardSchema))) &&
        new Set(state.blocks.map(b => b?.uid)).size === state.blocks.length &&
        state.blocks.every(b => b && typeof b.uid === 'string' && (b.id === null || Number.isInteger(b.id) && b.id > 0) &&
          ['title', 'content', 'decision'].every(f => typeof b[f] === 'string') && validRefs(b.refs) &&
          (b.forwards === undefined || Array.isArray(b.forwards) && b.forwards.every(validDestination) &&
            (!b.forwards.length || !!ctx.forwardSchema && state.forwardSchema === ctx.forwardSchema)) &&
          (b.id === null || b.base && typeof b.base === 'object' && !Array.isArray(b.base) && validRefs(b.baseRefs))) && validRefs(state.refs);
    }
    function validRefs(refs) { return Array.isArray(refs) && refs.every(r => r && kinds.includes(r.kind) && Number.isInteger(r.id) && r.id > 0); }
    const api = {
      snapshot, changed,
      needsTransaction: () => ctx.kind === 'notes' ? changed() || savedLinks.length > 0 : touched,
      assertReady() { if (proposal) throw Error('Validez ou annulez la transformation du paragraphe avant d’enregistrer.'); },
      get pending() { return pending; },
      setPending(plan) { pending = copy(plan); notify(); },
      lock(value) {
        locked = value; closeMenu();
        if (locked) {
          for (const el of form.querySelectorAll('button,input,select,textarea')) {
            controlsBeforeLock.set(el, el.disabled); el.disabled = true;
          }
        } else {
          for (const [el, disabled] of controlsBeforeLock) el.disabled = disabled;
          controlsBeforeLock.clear();
        }
      },
      destroy() { if (dialog) dialog.close(); dead = true; clearTimeout(timer); closeMenu(); listeners.forEach(remove => remove()); api.lock(false); root.remove(); menu.remove(); editorShell.before(content); editorShell.remove(); },
      draft: {
        capture: () => changed() || pending ? { version: 1, schema: ctx.schema, partial: true,
          blocks: copy(blocks.filter(blockChanged)), refs: ctx.kind === 'points' ? ctx.readRefs() : [],
          baseRefs: copy(pointBaseRefs), touched, pending: copy(pending), ...forwardState(),
          ...([...inlineMentions.values()].some(mention => mention.todo) ? { todoSchema: ctx.todo.schema } : {}),
          ...(inlineMentions.size ? { inlineMentions: copy([...inlineMentions]) } : {}) } : null,
        compatible,
        restore(state) {
          if (!compatible(state)) throw Error('Brouillon structuré incompatible avec ce mapping.');
          inlineMentions.clear();
          futureDrafts.clear();
          for (const draft of state.futureMeetings || []) futureDrafts.set(draft.id, copy(draft));
          nextFutureId = Math.min(0, ...futureDrafts.keys()) - 1;
          for (const [text, link] of state.inlineMentions || []) inlineMentions.set(text, copy(link));
          if (state.partial) {
            const stored = new Map(state.blocks.map(b => [b.uid, b]));
            blocks = initialBlocks.map(b => copy(stored.get(b.uid) || b));
            blocks.push(...copy(state.blocks.filter(b => !initialByUid.has(b.uid))));
          } else blocks = copy(state.blocks);
          touched = !!state.touched || state.blocks.some(blockChanged); pending = copy(state.pending || null); pointBaseRefs = copy(state.baseRefs || []);
          if (ctx.kind === 'points') ctx.writeRefs(state.refs);
          renderBlocks(); renderPointChips(); renderForwardSummary(); closeMenu(); proposal = null; proposalBox.hidden = true;
        },
        preview(state) {
          if (!state || !Array.isArray(state.blocks)) return '';
          const label = ref => ref && kinds.includes(ref.kind) && Number.isInteger(ref.id)
            ? state.schema === ctx.schema ? refLabel(ref) : ref.kind + ' #' + ref.id : 'Référence non reconnue';
          return state.blocks.filter(b => b && typeof b === 'object').map(b => [b.title, b.content, b.decision,
            ...(Array.isArray(b.refs) ? b.refs : []).map(label),
            ...(Array.isArray(b.forwards) ? b.forwards : []).map(id => "Renvoi vers " + meetingLabel(id))].join('\n')).join('\n\n') +
            (Array.isArray(state.refs) && state.refs.length ? '\nRattachements : ' + state.refs.map(label).join(' ; ') : '');
        },
      },
    };
    return api;
  }
  return { create };
})();
