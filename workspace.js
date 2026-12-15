/* Grist remains the source of truth. Only mapping is stored in widget options. */
(() => {
  "use strict";
  const { searchableSelect } = window.workspaceReferencePicker;
  const $ = (id) => document.getElementById(id);
  const esc = (v) =>
    String(v ?? "").replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c],
    );
  const phonePointer = window.matchMedia("(pointer: coarse)");
  const isPhone = () =>
    phonePointer.matches &&
    Math.min(screen.width, screen.height) < 600 &&
    window.innerWidth <= 1000;
  let phoneMode = isPhone(),
    phoneListScroll = 0;
  document.body.classList.toggle("phone-mode", phoneMode);
  const searchLabel = $("search").closest("label"),
    searchHome = document.createComment("search position");
  searchLabel.before(searchHome);
  const resetFilterHome = $("resetFilters").parentElement;
  const editionHome = $("editionButton").parentElement;
  function placePhoneControls() {
    if (phoneMode) {
      $("phoneSearch").append(searchLabel);
      $("phoneFilters").after($("resetFilters"), $("editionButton"));
    } else {
      searchHome.after(searchLabel);
      resetFilterHome.append($("resetFilters"));
      editionHome.prepend($("editionButton"));
    }
  }
  placePhoneControls();
  function phoneDetail(show) {
    if (!phoneMode) return;
    if (show && !document.body.classList.contains("phone-detail"))
      phoneListScroll = $("list").scrollTop;
    document.body.classList.toggle("phone-detail", show);
    if (!show) $("list").scrollTop = phoneListScroll;
    scheduleWorkspaceLocationSave();
  }
  const norm = (s) =>
    String(s ?? "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]/gi, "")
      .toLowerCase();
  const schemas = {
    projects: {
      label: "Projets",
      aliases: ["Projets", "Projet", "Projects"],
      fields: [
        "Code",
        "Titre",
        "Description",
        "Responsable",
        "DateDebut",
        "DateFin",
        "Statut",
      ],
    },
    streams: {
      label: "Chantiers",
      aliases: ["Chantiers", "Chantier"],
      fields: [
        "Code",
        "Titre",
        "Projet",
        "Responsable",
        "DateDebut",
        "DateFin",
        "Echeance",
        "Statut",
        "Avancement",
        "TacheOrigine",
      ],
    },
    tasks: {
      label: "Tâches",
      aliases: ["Taches", "Tache", "Tasks"],
      fields: [
        "Code",
        "Titre",
        "Chantier",
        "Responsable",
        "DateDebut",
        "DateFin",
        "Echeance",
        "Statut",
        "Avancement",
        "ActionOrigine",
        "Transforme",
      ],
    },
    notes: {
      label: "Notes et réunions",
      aliases: ["Notes", "Reunions"],
      fields: [
        "Code",
        "Titre",
        "Instance",
        "Date",
        "Nom",
        "PointsReportes",
        "Responsable",
        "ParticipantsInternes",
        "ParticipantsExternes",
        "Contenu",
        "Etat",
        "Projet",
        "Chantiers",
        "Taches",
      ],
    },
    points: {
      label: "Points de discussion",
      aliases: ["Points", "PointsDiscussion", "PointsDeDiscussion"],
      fields: [
        "Code",
        "Titre",
        "NoteOrigine",
        "Contenu",
        "Decision",
        "Projets",
        "Chantiers",
        "Taches",
        "Ordre",
      ],
    },
    actions: {
      label: "Actions",
      aliases: ["Actions", "Action", "Todos"],
      fields: [
        "Code",
        "Titre",
        "Responsable",
        "DateDebut",
        "DateFin",
        "Statut",
        "Echeance",
        "Commentaire",
        "NoteOrigine",
        "PointOrigine",
        "Projet",
        "Chantier",
        "Tache",
        "Transforme",
      ],
    },
  };
  for (const k of ["projects", "streams", "tasks", "actions"]) {
    schemas[k].fields.push("ResponsableDiPSi");
    if (!schemas[k].fields.includes("Avancement"))
      schemas[k].fields.push("Avancement");
  }
  for (const schema of Object.values(schemas)) schema.fields.push("Archive");
  const teamSchema = {
    label: "Équipe",
    aliases: ["Équipe", "Equipe", "Collaborateurs", "Collaborateur"],
    fields: ["Nom", "Prenom", "Email", "Service"],
    fieldAliases: {
      Nom: ["Nom", "Nom de famille"],
      Prenom: ["Prénom", "Prénom usuel"],
      Email: ["Email", "E-mail", "Adresse email", "Adresse e-mail", "Courriel"],
      Service: ["Service"],
    },
  };
  const aliases = {
    Titre: ["Titre", "Nom", "Name", "Title", "Tache"],
    Nom: ["Nom", "NomReunion", "TitreReunionLibre"],
    Responsable: ["Responsable", "Owner", "AssignedTo"],
    ResponsableDiPSi: [
      "ResponsableExterne",
      "Responsable externe",
      "ResponsableDiPSi",
      "Responsable DiPSi",
    ],
    DateDebut: ["DateDebut", "Date de début", "Debut", "StartDate"],
    DateFin: ["DateFin", "Date de fin", "Deadline", "Fin", "DueDate"],
    Contenu: ["Contenu", "CompteRendu", "Notes", "Texte"],
    ParticipantsInternes: ["Participants internes", "ParticipantsEquipe"],
    ParticipantsExternes: ["Participants externes"],
    NoteOrigine: ["NoteOrigine", "Reunion", "Note"],
    Echeance: ["Echeance", "DeadlineTexte"],
  };
  const actionDirectFields = { projects: "Projet", streams: "Chantier", tasks: "Tache" };
  const links = {
    streams: { Projet: "projects", TacheOrigine: "tasks" },
    tasks: { Chantier: "streams", ActionOrigine: "actions" },
    notes: { Projet: "projects", Chantiers: "streams", Taches: "tasks", PointsReportes: "points" },
    points: {
      NoteOrigine: "notes",
      Projets: "projects",
      Chantiers: "streams",
      Taches: "tasks",
    },
    actions: {
      PointOrigine: "points",
      Projet: "projects",
      Chantier: "streams",
      Tache: "tasks",
      NoteOrigine: "notes",
    },
  };
  const multi = new Set(["Projets", "Chantiers", "Taches", "PointsReportes"]);
  const hierarchyParentField = { streams: "Projet", tasks: "Chantier" };
  function hasParentList(kind) {
    const field = hierarchyParentField[kind];
    return !!field && col(kind, field)?.type === "RefList:" + cfg(links[kind][field]).table;
  }
  function isMultiLink(kind, field) {
    const type = col(kind, field)?.type || "";
    if (["Projet", "Projets", "Chantier", "Chantiers", "Tache", "Taches", "PointsReportes"].includes(field) && /^Ref(List)?:/.test(type))
      return type.startsWith("RefList:");
    return multi.has(field);
  }
  const parentIds = raw => [...new Set(values(raw).map(Number).filter(id => id > 0))].sort((a, b) => a - b);
  function hasMultipleParents(kind, row) {
    return hasParentList(kind) && parentIds(val(kind, row, hierarchyParentField[kind])).length > 1;
  }
  const installation = window.workspaceInstallation?.({ ...schemas, team: teamSchema, instances: { fields: ["Nom"] } }, links);
  const textareas = new Set([
    "Contenu",
    "Decision",
    "Description",
    "Commentaire",
  ]);
  let mapping = {},
    draft = {},
    meta = [],
    tables = [],
    data = {},
    view = phoneMode ? "actions" : "projects",
    selection = null,
    editing = null,
    busy = false,
    loaded = false,
    request = 0;
  let editionEnabled = false,
    moving = false,
    dragged = null;
  const folded = new Set(),
    searchFolded = new Set(),
    ownerFolded = new Set();
  let treeSearch = "";
  let projectOwners = "";
  const statuses = window.workspaceStatuses;
  const statusCatalogs = new Map();
  function statusCatalog(column) {
    const table = statuses.findTable(column);
    if (!table) return null;
    const records = tableRows(table);
    const cached = statusCatalogs.get(table);
    if (cached?.meta === meta && cached.records === records) return cached.catalog;
    const catalog = statuses.build(meta.filter(field => field.table === table), records);
    statusCatalogs.set(table, { meta, records, catalog });
    return catalog;
  }
  function statusInfo(kind, row, field = "Statut") {
    return statusCatalog(col(kind, field))?.get(Number(val(kind, row, field)));
  }
  function closed(kind, row, field = "Statut") {
    const value = statusInfo(kind, row, field)?.category || statuses.classify(displayValue(kind, row, field));
    return value !== "open";
  }
  function statusVisible(kind, row) {
    return $("showClosed").checked || !closed(kind, row);
  }
  function visibleDependentTree(node) {
    if (!node || node.k === "actions") return null;
    const kids = node.kids.map(visibleDependentTree).filter(Boolean);
    const activeAction = node.kids.some(child => child.k === "actions" && statusVisible(child.k, child.r));
    return statusVisible(node.k, node.r) || kids.length || activeAction ? { ...node, kids } : null;
  }
  function foldState(key) {
    if (key.startsWith("left-owner-")) return ownerFolded;
    return key.startsWith("left-") && treeSearch ? searchFolded : folded;
  }
  const knownBranches = new Set();
  let mappingSaving = false;
  let installationPending = null, installing = false;
  let observedMappingSignature=null, mappingOptionsRevision=0, committedMappingRevision=0;
  let optionWriteQueue=Promise.resolve();
  let mappingWasSaved = false,
    nativeTable = null,
    nativeIds = null;
  let nativeRevision = 0,
    nativePending = false,
    nativeWarning = "",
    referenceWarning = "",
    resumeTimer = null;
  function selectedViewFetcher() {
    return grist.viewApi?.fetchSelectedTable
      ? (opts) => grist.viewApi.fetchSelectedTable(opts)
      : typeof grist.fetchSelectedTable === "function"
        ? (opts) => grist.fetchSelectedTable(opts)
        : null;
  }
  function acceptNativeScope(table, records) {
    nativeTable = table;
    nativeIds = new Set(rows(records).map((r) => Number(r.id)));
    nativePending = false;
    nativeWarning = "";
    scopeAllowed = new WeakMap();
    const selected =
      selection && (data[selection.k] || []).find((r) => r.id === selection.id);
    if (selected && !editing && !nativeMatch(selection.k, selected))
      selection = null;
  }
  async function refreshNativeScope() {
    if (demo || !window.grist) return;
    const fetcher = selectedViewFetcher();
    if (!fetcher) return;
    const stamp = ++nativeRevision;
    if (nativeIds === null) {
      nativePending = true;
      nativeWarning = "Chargement des filtres Grist…";
    }
    try {
      const [table, records] = await Promise.all([
        grist.selectedTable.getTableId(),
        fetcher({ format: "columns", keepEncoded: true, expandRefs: false }),
      ]);
      if (stamp === nativeRevision) acceptNativeScope(table, records);
    } catch (err) {
      if (stamp === nativeRevision) {
        nativePending = nativeIds === null;
        nativeWarning = nativePending
          ? "Filtres Grist en attente de connexion."
          : "Connexion Grist interrompue : dernier filtre conservé.";
      }
    }
  }
  function scheduleNativeResume() {
    if (demo || document.visibilityState === "hidden") return;
    clearTimeout(resumeTimer);
    resumeTimer = setTimeout(async () => {
      if (!loaded) return;
      if (moving) {
        scheduleNativeResume();
        return;
      }
      await refreshNativeScope();
      await load();
    }, 100);
  }
  document.addEventListener("visibilitychange", scheduleNativeResume);
  window.addEventListener("focus", scheduleNativeResume);
  window.addEventListener("online", scheduleNativeResume);
  window.addEventListener("pageshow", scheduleNativeResume);
  const refRows = new Map();
  const teamLabels = new Map();
  const referenceIndexes = new Map();
  let scopeAllowed = new WeakMap(),
    advancedSets = null;
  const defaultNames = Object.fromEntries(
    Object.entries(schemas).map(([k, v]) => [k, v.label]),
  );
  function fieldLabel(k, f) {
    const custom = cfg(k).fieldLabels?.[f];
    if (k === "notes" && f === "Nom") return custom || "Titre de la réunion (si pas une instance)";
    return (
      cfg(k).extraFields?.find((x) => x.id === f)?.label ||
      (f === "ResponsableDiPSi" && norm(custom) === "responsabledipsi"
        ? ""
        : custom) ||
      {
        ResponsableDiPSi: "Responsable externe",
        ParticipantsInternes: "Participants internes",
        ParticipantsExternes: "Participants externes",
        DateDebut: "Date de début",
        DateFin: "Date de fin",
        Echeance: "Échéance (texte libre)",
      }[f] ||
      (links[k]?.[f] && cfg(links[k][f]).label) ||
      relationLabel(f)
    );
  }
  function applyLabels() {
    for (const k of Object.keys(schemas)) {
      schemas[k].label = cfg(k).label || defaultNames[k];
      kindLabels[k] = cfg(k).label || defaultKindNames[k];
    }
    document.querySelector('button[data-view="projects"]').textContent =
      cfg("projects").label || "Projets";
    $("projectFilterLabel").textContent = cfg("projects").label || "Projet";
  }
  function tableRows(table) {
    const k = Object.keys(schemas).find((k) => cfg(k).table === table);
    return k ? data[k] || [] : refRows.get(table) || [];
  }
  function referenceRow(table, id) {
    const source = tableRows(table),
      cached = referenceIndexes.get(table);
    if (!cached || cached.source !== source)
      referenceIndexes.set(table, {
        source,
        byId: new Map(source.map((r) => [r.id, r])),
      });
    return referenceIndexes.get(table).byId.get(Number(id));
  }
  function isTeamReference(column) {
    return !!cfg("team").table && /^Ref(List)?:/.test(column?.type || "") &&
      column.type.split(":")[1] === cfg("team").table;
  }
  function meetingGuestColumn(participants = col("notes", "ParticipantsInternes")) {
    const defaults = window.workspaceDefaults;
    if (!defaults || !isTeamReference(participants)) return null;
    const helper = meta.find(column => column.table === cfg("notes").table && column.colId === defaults.participants);
    return defaults.mergesParticipants(participants, helper, cfg("team").table, cfg("team").fields?.Email) ? helper : null;
  }
  function teamName(row) {
    return String(val("team", row, "Prenom")).trim() || String(val("team", row, "Nom")).trim();
  }
  function teamChoice(row) {
    if (teamLabels.has(row.id)) return teamLabels.get(row.id);
    const groups = new Map();
    for (const person of tableRows(cfg("team").table)) {
      const key = norm(teamName(person)) || "member:" + person.id;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(person);
    }
    for (const group of groups.values()) {
      const labels = group.map(person => {
        const first = teamName(person) || "Membre #" + person.id;
        if (group.length === 1) return first;
        const full = [...new Set([first, val("team", person, "Nom")].filter(Boolean))].join(" ");
        return [full, displayValue("team", person, "Service")].filter(Boolean).join(" · ");
      });
      const counts = new Map();
      for (const label of labels) counts.set(norm(label), (counts.get(norm(label)) || 0) + 1);
      group.forEach((person, i) => {
        const label = labels[i];
        teamLabels.set(person.id, counts.get(norm(label)) > 1 ? label + " · #" + person.id : label);
      });
    }
    return teamLabels.get(row.id) || "Membre #" + row.id;
  }
  function teamSearch(row) {
    return [teamName(row), val("team", row, "Nom"), displayValue("team", row, "Service")].filter(Boolean).join(" ");
  }
  function refText(m, value, row, depth = 0) {
    if (!m || !/^Ref(List)?:/.test(m.type || "") || depth > 5)
      return Array.isArray(value)
        ? values(value).join(", ")
        : String(value ?? "");
    const catalog = statusCatalog(m);
    if (catalog) return catalog.get(Number(value))?.label || "";
    if (isTeamReference(m) && (cfg("team").fields?.Prenom || cfg("team").fields?.Nom))
      return values(value).filter(id => Number(id) > 0).map(id => {
        const person = referenceRow(cfg("team").table, id);
        return person ? teamName(person) || "Membre #" + person.id : "[Référence indisponible]";
      }).join(", ");
    const display = meta.find((c) => c.id === Number(m.displayCol));
    if (display && row && row[display.colId] != null)
      return values(row[display.colId]).join(", ");
    const visible = meta.find((c) => c.id === Number(m.visibleCol)) ||
      (m.id === col("notes", "Instance")?.id ? instanceNameColumn(m) : null);
    const table = m.type.split(":")[1];
    return values(value)
      .filter((id) => Number(id) !== 0)
      .map((id) => {
        const r = referenceRow(table, id);
        if (!r) return "[Référence indisponible]";
        return visible
          ? refText(visible, r[visible.colId], r, depth + 1)
          : String(r.id);
      })
      .join(", ");
  }
  function displayValue(k, r, f) {
    return refText(col(k, f), val(k, r, f), r);
  }
  async function loadReferences() {
    const missing=[];
    teamLabels.clear();
    referenceWarning="";
    let frontier = Object.keys(schemas)
      .flatMap((k) => Object.keys(cfg(k).fields || {}).map((f) => col(k, f)))
      .filter((c) => /^Ref(List)?:/.test(c?.type || ""));
    const team = cfg("team").table;
    if (team) {
      try {
        refRows.set(team, rows(await grist.docApi.fetchTable(team)));
      } catch {
        refRows.delete(team);
        missing.push("Équipe → " + team);
      }
      frontier.push(col("team", "Service"));
      frontier = frontier.filter(column => /^Ref(List)?:/.test(column?.type || ""));
    }
    const doneTables = new Set(team ? [team] : []),
      doneColumns = new Set();
    for (let depth = 0; frontier.length && depth < 5; depth++) {
      const columns = frontier.filter((c) => !doneColumns.has(c.id));
      columns.forEach((c) => doneColumns.add(c.id));
      const needed = [
        ...new Set(columns.map((c) => c.type.split(":")[1])),
      ].filter((t) => !doneTables.has(t));
      await Promise.all(
        needed.map(async (table) => {
          doneTables.add(table);
          if (!tables.some(t=>t.tableId===table)) {
            refRows.delete(table);
            missing.push(...columns.filter(c=>c.type.split(':')[1]===table).map(c=>`${c.table}.${c.colId} → ${table}`));
            return;
          }
          if (!Object.keys(schemas).some(k => cfg(k).table === table))
            refRows.set(table, rows(await grist.docApi.fetchTable(table)));
        }),
      );
      frontier = columns
        .map((c) => meta.find((m) => m.id === Number(c.visibleCol)))
        .filter((c) => /^Ref(List)?:/.test(c?.type || ""));
    }
    if(missing.length)referenceWarning="Références vers des tables introuvables : " + [...new Set(missing)].join(" ; ") + ". Vérifiez le type de ces colonnes dans Grist. Les autres données restent affichées.";
  }
  function nativeKind() {
    return Object.keys(schemas).find((k) => cfg(k).table === nativeTable);
  }
  function nativeMatch(k, r) {
    if (nativePending && nativeIds === null) return false;
    return scopeMatch(nativeKind(), nativeIds, k, r, true);
  }
  function scopeMatch(source, nativeIds, k, r, nativeScope=false) {
    if (!source || !nativeIds) return true;
    const nativeMatch = (kind, row) => scopeMatch(source, nativeIds, kind, row, nativeScope);
    // The global action list ignores native project filters; explicit widget filters still apply.
    if(nativeScope && view==='actions' && ['projects','streams','tasks'].includes(source))return true;
    if (k === source) return nativeIds.has(r.id);
    // Meetings and discussion points are transverse, not descendants of the
    // source project hierarchy. Their own native/widget filters still apply.
    if(nativeScope && ['projects','streams','tasks'].includes(source) &&
       (k==='notes'||k==='points'||view==='notes'&&k==='actions'))return true;
    const sourceRows=data[source]||[];
    let allowed=scopeAllowed.get(nativeIds);
    if(!allowed) {
      allowed=sourceRows.filter(row=>nativeIds.has(row.id));
      scopeAllowed.set(nativeIds,allowed);
    }
    // A full source view does not impose a relationship on independent records.
    // An empty filtered selection remains restrictive when the source has rows.
    if(nativeScope && nativeIds.size===sourceRows.length && allowed.length===sourceRows.length)return true;
    if(k==='notes' && ['projects','streams','tasks'].includes(source)) {
      return allowed.some(row=>linkedTo(source,row,'notes',r)) || (data.points||[]).some(p=>has('points',p,'NoteOrigine',r)&&nativeMatch('points',p));
    }
    if (k === "actions" && multiActionLinks() && Object.hasOwn(actionDirectFields, source))
      return allowed.some(parent => actionAssociatedWith(source, parent, r));
    if (source === "projects")
      return k === "points"
        ? pointProjects(r).some((p) => nativeIds.has(p.id))
        : linkedProjects(k, r).some(p => nativeIds.has(p.id));
    if (source === "streams") {
      if (k === "projects")
        return allowed.some((s) => has("streams", s, "Projet", r));
      if (k === "tasks")
        return targets(k, r, "Chantier").some((s) => nativeIds.has(s.id));
      if (k === "actions") {
        const p = actionParent(r);
        return p?.[0] === "streams"
          ? nativeIds.has(p[1].id)
          : p?.[0] === "tasks" && nativeMatch("tasks", p[1]);
      }
      return allowed.some((s) => linkedTo("streams", s, k, r));
    }
    if (source === "tasks") {
      if (k === "streams")
        return allowed.some((t) => has("tasks", t, "Chantier", r));
      if (k === "projects")
        return allowed.some(t => linkedProjects("tasks", t).some(project => project.id === r.id));
      if (k === "actions")
        return targets(k, r, "Tache").some((t) => nativeIds.has(t.id));
      return allowed.some((t) => linkedTo("tasks", t, k, r));
    }
    if (source === "notes") {
      if (k === "points" || k === "actions")
        return targets(k, r, "NoteOrigine").some((n) => nativeIds.has(n.id));
      return (
        allowed.some((n) => linkedTo(k, r, "notes", n)) ||
        (data.points || []).some(
          (p) => nativeMatch("points", p) && linkedTo(k, r, "points", p),
        )
      );
    }
    if (source === "points") {
      if (k === "notes")
        return allowed.some((p) => has("points", p, "NoteOrigine", r));
      if (k === "actions")
        return targets(k, r, "PointOrigine").some((p) => nativeIds.has(p.id));
      return allowed.some((p) => linkedTo(k, r, "points", p));
    }
    if (source === "actions")
      return allowed.some((a) =>
        k === "notes"
          ? has("actions", a, "NoteOrigine", r)
          : k === "points"
            ? has("actions", a, "PointOrigine", r)
            : linkedTo(k, r, "actions", a),
      );
    return true;
  }
  let advancedRules = [], advancedSelected = [], advancedJoin='and';
  const advancedOptionKey='workspaceAdvancedFiltersV1';
  let advancedDraftRestore=null, advancedRevision=0, advancedSignature=null, advancedPersistTimer=null, advancedClosing=false;
  const quickSelections = {
    projectFilter: [],
    ownerFilter: [],
    statusFilter: [],
  };
  const filterFlags = ["unlinked", "overdue", "showArchived", "showClosed"];
  const viewFilterKeys = ["ownerFilter", "statusFilter"];
  const activeFilterFlags = () => view === "actions" ? filterFlags : ["showArchived", "showClosed"];
  const viewFilters = {};
  function rememberViewFilters() {
    viewFilters[view] = Object.fromEntries(viewFilterKeys.map(id => [id, quickSelections[id]]));
  }
  function restoreViewFilters() {
    for (const id of viewFilterKeys) quickSelections[id] = viewFilters[view]?.[id] || [];
  }
  function setTrackingView(next) {
    if (next === view) return;
    rememberViewFilters();
    view = next;
    restoreViewFilters();
  }
  function fieldValues(m, value, row) {
    if (m?.type?.startsWith("RefList:"))
      return values(value).length
        ? values(value).map((id) => refText(m, id, null))
        : [""];
    if (m?.type === "ChoiceList")
      return values(value).length ? values(value).map(String) : [""];
    return [
      m?.type?.startsWith("Date") ? dateText(value) : refText(m, value, row),
    ];
  }
  function filterValues(k, r, f) {
    return fieldValues(col(k, f), val(k, r, f), r);
  }
  function ownerOptions(kind, row) {
    const column = col(kind, "Responsable");
    if (!isTeamReference(column))
      return filterValues(kind, row, "Responsable").filter(Boolean).map(name => [name, name]);
    return values(val(kind, row, "Responsable")).filter(value => Number(value) > 0).map(id => {
      const person = referenceRow(cfg("team").table, id);
      return ["team:" + id, person ? teamChoice(person) : "Membre indisponible #" + id];
    });
  }
  function quickChoice(id) {
    return quickSelections[id] || [];
  }
  function projectOwnerFilterActive() {
    return view === "projects" && quickChoice("ownerFilter").length > 0;
  }
  function draftAdvancedRule() {
    return {
      kind: $("advancedKind").value,
      column: $("advancedField").value,
      columnRef: meta.find(c=>c.table===cfg($("advancedKind").value).table && c.colId===$("advancedField").value)?.id,
      ...(advancedSelected.length
        ? { values: [...advancedSelected] }
        : { value: $("advancedValue").value }),
    };
  }
  function quickUI(id, opts) {
    const select = $(id);
    let wrapper = select.parentElement;
    if (wrapper.tagName === "LABEL") {
      const div = document.createElement("div");
      div.className = "quick-filter " + wrapper.className;
      wrapper.replaceWith(div);
      while (wrapper.firstChild) div.append(wrapper.firstChild);
      wrapper = div;
    }
    const caption = wrapper.querySelector("span")?.textContent || id;
    select.hidden = true;
    select.setAttribute("aria-hidden", "true");
    select.tabIndex = -1;
    let choices = wrapper.querySelector("select.quick-source");
    if (!choices) {
      choices = document.createElement("select");
      choices.className = "quick-source";
      choices.multiple = true;
      wrapper.append(choices);
      searchableSelect(choices, {
        label: caption,
        listId: id + "-choices",
        emptyLabel: "Tous",
        floating: true,
      });
      choices.parentElement.classList.add("quick-picker");
      choices.previousElementSibling.classList.add("quick-search");
      choices.onchange = () => {
        quickSelections[id] = [...choices.selectedOptions].map(o => o.value).filter(Boolean);
        filterOptions();
        render();
        persistFilters(true);
      };
    }
    const selected = quickChoice(id);
    choices.innerHTML = '<option value=""' + (!selected.length ? ' selected' : '') + '>Tous</option>' +
      opts.map(([value, label]) => `<option value="${esc(value)}" ${selected.includes(String(value)) ? 'selected' : ''}>${esc(label)}</option>`).join('');
    const input = choices.previousElementSibling;
    input.setAttribute("aria-label", caption);
    choices.nextElementSibling.setAttribute("aria-label", caption);
  }

  function advancedMatch(k, r) {
    if (!advancedSets) {
      advancedSets = new Map();
      const rules = [...advancedRules];
      if ($("advancedValue").value.trim() || advancedSelected.length)
        rules.push(draftAdvancedRule());
      for (const source of new Set(rules.map((rule) => rule.kind))) {
        const group = rules.filter((rule) => rule.kind === source);
        const allowed = new Set(
          (data[source] || [])
            .filter((row) =>
              group[advancedJoin==='or'?'some':'every']((rule) => {
                const c = meta.find(
                  (c) =>
                    c.table === cfg(source).table && c.colId === rule.column,
                );
                const value = c?.type?.startsWith("Date")
                  ? dateText(row[rule.column])
                  : refText(c, row[rule.column], row);
                return rule.values
                  ? fieldValues(c, row[rule.column], row).some((v) =>
                      rule.values.includes(v),
                    )
                  : norm(value).includes(norm(rule.value));
              }),
            )
            .map((row) => row.id),
        );
        advancedSets.set(source, allowed);
      }
    }
    if(!advancedSets.size)return true;
    return [...advancedSets][advancedJoin==='or'?'some':'every'](([source, allowed]) =>
      scopeMatch(source, allowed, k, r),
    );
  }
  function mappedFilterColumns(kind) {
    if (!schemas[kind] || !cfg(kind).table) return new Set();
    return new Set(
      fieldsFor(kind)
        .map((field) => cfg(kind).fields?.[field])
        .filter(Boolean),
    );
  }
  function advancedUI(resetField = false) {
    advancedRules = advancedRules.map(rule=>{
      const current=meta.find(c=>c.table===cfg(rule.kind).table && Number(c.id)===Number(rule.columnRef));
      return current?{...rule,column:current.colId}:rule;
    }).filter(rule=>mappedFilterColumns(rule.kind).has(rule.column));
    $("advancedJoin").value=advancedJoin;
    const old = advancedDraftRestore?.kind || $("advancedKind").value;
    $("advancedKind").innerHTML = Object.keys(schemas)
      .filter((k) => cfg(k).table)
      .map((k) => `<option value="${k}">${esc(schemas[k].label)}</option>`)
      .join("");
    if (old) $("advancedKind").value = old;
    if (!$("advancedKind").value) $("advancedKind").selectedIndex = 0;
    const k = $("advancedKind").value,
      oldField = advancedDraftRestore?.column || (resetField ? "" : $("advancedField").value);
    $("advancedField").innerHTML = meta
      .filter(
        (c) =>
          c.table === cfg(k).table &&
          mappedFilterColumns(k).has(c.colId) &&
          c.colId !== "manualSort" &&
          !c.colId.startsWith("gristHelper_"),
      )
      .map((c) => {
        const f = Object.keys(cfg(k).fields || {}).find(
          (f) => cfg(k).fields[f] === c.colId,
        );
        return `<option value="${esc(c.colId)}">${esc(f ? fieldLabel(k, f) : c.label || c.colId)}</option>`;
      })
      .join("");
    if(advancedDraftRestore) {
      const current=meta.find(c=>c.table===cfg(k).table && Number(c.id)===Number(advancedDraftRestore.columnRef));
      if(current)advancedDraftRestore.column=current.colId;
      $("advancedValue").value=advancedDraftRestore.value;
      advancedSelected=[...advancedDraftRestore.values];
    }
    const desiredField=advancedDraftRestore?.column || oldField;
    if (desiredField && !mappedFilterColumns(k).has(desiredField)) {
      advancedSelected = [];
      $("advancedValue").value = "";
    }
    if (desiredField) $("advancedField").value = desiredField;
    advancedDraftRestore=null;
    if (!$("advancedField").value) $("advancedField").selectedIndex = 0;
    const hasField = !!$("advancedField").value;
    for (const id of ["advancedField", "advancedValue", "advancedAdd"])
      $(id).disabled = !hasField;
    if (!hasField) {
      advancedSelected = [];
      $("advancedValue").value = "";
    }
    const count =
      advancedRules.length +
      ($("advancedValue").value.trim() || advancedSelected.length ? 1 : 0);
    const column = meta.find(
      (c) => c.table === cfg(k).table && c.colId === $("advancedField").value,
    );
    const choices = column
      ? [
          ...new Set(
            (data[k] || [])
              .filter((r) => nativeMatch(k, r))
              .flatMap((r) => fieldValues(column, r[column?.colId], r)),
          ),
        ].sort((a, b) => a.localeCompare(b))
      : [];
    const query=norm($("advancedValue").value);
    const options=[...new Set([...choices,...advancedSelected])];
    $("advancedChoices").innerHTML=
      (advancedSelected.length?'<button type="button" data-clear-advanced-choices>Effacer les choix</button>':'')+
      options.map(value=>`<label ${query&&!norm(value||'(Vide)').includes(query)?'hidden':''}><input type="checkbox" data-advanced-choice value="${esc(value)}" ${advancedSelected.includes(value)?'checked':''}>${esc(value||'(Vide)')}</label>`).join('')+
      (!options.some(value=>!query||norm(value||'(Vide)').includes(query))?'<p class="muted" role="status">Aucune valeur correspondante. Vous pouvez utiliser la recherche libre.</p>':'');
    $("advancedSelectionCount").textContent=advancedSelected.length?`(${advancedSelected.length} choix)`:'';
    if(!$("advancedChoices").hidden)positionAdvancedChoices();
    $("advancedCount").textContent = count
      ? `(${count} actif${count > 1 ? "s" : ""})`
      : "";
    $("advancedChips").innerHTML = advancedRules
      .map(
        (rule, i) =>
          `<button type="button" data-remove-filter="${i}">${esc(schemas[rule.kind].label)} · ${esc(meta.find((c) => c.table === cfg(rule.kind).table && c.colId === rule.column)?.label || rule.column)} : ${esc(rule.values ? rule.values.map((v) => v || "(Vide)").join(" ou ") : rule.value)} ×</button>`,
      )
      .join(`<span class="advanced-join-label">${advancedJoin==='or'?'OU':'ET'}</span>`);
  }
  function positionAdvancedChoices() {
    const popup=$("advancedChoices");
    if(popup.hidden)return;
    const input=$("advancedValue").getBoundingClientRect();
    const viewport=window.visualViewport, top=viewport?.offsetTop||0, bottom=top+(viewport?.height||innerHeight);
    const availableBelow=bottom-input.bottom-8, availableAbove=input.top-top-8;
    const width=Math.min(Math.max(input.width,240),innerWidth-16),left=Math.max(8,Math.min(input.left,innerWidth-width-8));
    let below=availableBelow>=Math.min(220,availableAbove);
    const menuHeight=Math.min(260,popup.scrollHeight+2);
    // Keep the apply/clear buttons usable when phone controls wrap below the input.
    const coversAction=['advancedAdd','advancedClear'].some(id=>{
      const button=$(id).getBoundingClientRect();
      return left<button.right&&left+width>button.left&&input.bottom+4<button.bottom&&input.bottom+4+menuHeight>button.top;
    });
    if(below&&coversAction&&availableAbove>=Math.min(menuHeight,80))below=false;
    const height=Math.max(50,Math.min(260,below?availableBelow:availableAbove));
    Object.assign(popup.style,{position:'fixed',inset:'auto',margin:'0',left:left+'px',width:width+'px',maxHeight:height+'px'});
    popup.style.top=(below?input.bottom+4:Math.max(top+4,input.top-popup.getBoundingClientRect().height-4))+'px';
  }
  function closeAdvancedChoices() {
    const popup=$("advancedChoices");
    if(popup.hidePopover && popup.matches(':popover-open'))popup.hidePopover();
    popup.hidden=true;$("advancedValue").setAttribute('aria-expanded','false');
  }
  function openAdvancedChoices() {
    if(advancedClosing||$("advancedValue").disabled)return;
    $("advancedChoices").hidden=false;
    if($("advancedChoices").showPopover && !$("advancedChoices").matches(':popover-open'))$("advancedChoices").showPopover();
    $("advancedValue").setAttribute('aria-expanded','true');positionAdvancedChoices();
  }
  function advancedFilterState() {
    return {rules:structuredClone(advancedRules),join:advancedJoin,draft:{kind:$("advancedKind").value,column:$("advancedField").value,columnRef:meta.find(c=>c.table===cfg($("advancedKind").value).table && c.colId===$("advancedField").value)?.id,value:$("advancedValue").value,values:[...advancedSelected]}};
  }
  function persistFilters(immediate=false) {
    clearTimeout(advancedPersistTimer);
    if(demo||!loaded||!window.grist)return;
    const save=()=>{
      rememberViewFilters();
      const state = advancedFilterState();
      state.basic = {
        projectFilter: quickSelections.projectFilter,
        byView: viewFilters,
        search: $("search").value,
        flags: Object.fromEntries(filterFlags.map(id => [id, $(id).checked])),
      };
      state.revision = Math.max(Date.now(), advancedRevision + 1);
      advancedRevision = state.revision;
      advancedSignature=mappingSignature(state);
      setWidgetOption(advancedOptionKey,state).catch(error=>message('Filtres appliqués, mais leur mémorisation a échoué : '+error.message,true));
    };
    if(immediate)save();else advancedPersistTimer=setTimeout(save,250);
  }
  function receiveFilters(state) {
    if(!state||typeof state!=='object'||(Number(state.revision)||0)<advancedRevision)return false;
    const signature=mappingSignature(state);if(signature===advancedSignature)return false;
    advancedSignature=signature;advancedRevision=Number(state.revision)||0;
    advancedRules=(Array.isArray(state.rules)?state.rules:[]).filter(rule=>schemas[rule?.kind]&&typeof rule.column==='string').map(rule=>({kind:rule.kind,column:rule.column,columnRef:rule.columnRef,...(Array.isArray(rule.values)?{values:rule.values.map(String)}:{value:String(rule.value??'')})}));
    advancedJoin=state.join==='or'?'or':'and';
    const draft=state.draft||{};
    advancedDraftRestore={kind:schemas[draft.kind]?draft.kind:'',column:String(draft.column||''),columnRef:draft.columnRef,value:String(draft.value||''),values:Array.isArray(draft.values)?draft.values.map(String):[]};
    advancedSelected=[...advancedDraftRestore.values];
    $("advancedValue").value=advancedDraftRestore.value;
    const basic = state.basic;
    if (basic && typeof basic === "object") {
      const choices = value => Array.isArray(value) ? value.map(String).filter(Boolean) : [];
      quickSelections.projectFilter = choices(basic.projectFilter);
      for (const kind of ["projects", "streams", "notes", "actions"]) {
        viewFilters[kind] = Object.fromEntries(
          viewFilterKeys.map(id => [id, choices(basic.byView?.[kind]?.[id])]),
        );
      }
      restoreViewFilters();
      $("search").value = typeof basic.search === "string" ? basic.search : "";
      for (const id of filterFlags) $(id).checked = basic.flags?.[id] === true;
    }
    return true;
  }
  const layoutKey = "workspacePaneLayoutV1";
  let preferredSplit = 1.2 / 2.2,
    splitDrag = null;
  function paintSplit(fraction = preferredSplit) {
    const main = document.querySelector("main"),
      separator = $("paneSeparator");
    const style = getComputedStyle(main);
    const available =
      main.clientWidth -
      parseFloat(style.paddingLeft) -
      parseFloat(style.paddingRight) -
      26;
    const min = available > 0 ? Math.min(0.45, 260 / available) : 0.3,
      max = available > 0 ? Math.max(0.55, 1 - 280 / available) : 0.7;
    const value = Math.max(min, Math.min(max, fraction));
    main.style.setProperty("--left-fr", value + "fr");
    main.style.setProperty("--right-fr", 1 - value + "fr");
    separator.setAttribute("aria-valuemin", String(Math.round(min * 100)));
    separator.setAttribute("aria-valuemax", String(Math.round(max * 100)));
    separator.setAttribute("aria-valuenow", String(Math.round(value * 100)));
    return value;
  }
  async function rememberSplit() {
    if (!demo && window.grist)
      try {
        await setWidgetOption(layoutKey, { leftFraction: preferredSplit });
      } catch (err) {
        message(
          "La largeur des volets n’a pas pu être mémorisée : " + err.message,
          true,
        );
      }
  }
  const separator = $("paneSeparator");
  separator.onpointerdown = (e) => {
    if (e.button !== 0 || !matchMedia("(min-width:801px)").matches) return;
    e.preventDefault();
    splitDrag = { id: e.pointerId, before: preferredSplit };
    separator.setPointerCapture(e.pointerId);
    document.body.classList.add("resizing-panes");
  };
  separator.onpointermove = (e) => {
    if (splitDrag?.id !== e.pointerId) return;
    const main = document.querySelector("main"),
      rect = main.getBoundingClientRect(),
      style = getComputedStyle(main);
    const available =
      main.clientWidth -
      parseFloat(style.paddingLeft) -
      parseFloat(style.paddingRight) -
      26;
    preferredSplit = paintSplit(
      (e.clientX - rect.left - parseFloat(style.paddingLeft) - 13) / available,
    );
  };
  separator.onpointerup = (e) => {
    if (splitDrag?.id !== e.pointerId) return;
    splitDrag = null;
    separator.releasePointerCapture(e.pointerId);
    document.body.classList.remove("resizing-panes");
    rememberSplit();
  };
  separator.onpointercancel = () => {
    if (splitDrag) {
      preferredSplit = splitDrag.before;
      splitDrag = null;
      paintSplit();
    }
    document.body.classList.remove("resizing-panes");
  };
  separator.onlostpointercapture = () => {
    splitDrag = null;
    document.body.classList.remove("resizing-panes");
  };
  separator.onkeydown = (e) => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) return;
    e.preventDefault();
    preferredSplit = paintSplit(
      e.key === "Home"
        ? 0
        : e.key === "End"
          ? 1
          : paintSplit() +
            (e.key === "ArrowRight" ? 1 : -1) * (e.shiftKey ? 0.05 : 0.02),
    );
    rememberSplit();
  };
  separator.ondblclick = () => {
    preferredSplit = 1.2 / 2.2;
    paintSplit();
    rememberSplit();
  };
  window.addEventListener("resize", () => paintSplit());
  new ResizeObserver(() => paintSplit()).observe(
    document.querySelector("main"),
  );
  const optionKey = "projectWorkspaceMappingV1";
  function setWidgetOption(key,value) {
    const snapshot=structuredClone(value);
    const write=optionWriteQueue.then(()=>grist.setOption(key,snapshot));
    optionWriteQueue=write.catch(()=>{});
    return write;
  }
  function mappingSignature(config) {
    return JSON.stringify(config,(_key,value)=>value && typeof value==='object' && !Array.isArray(value)
      ? Object.fromEntries(Object.entries(value).sort(([a],[b])=>a.localeCompare(b))) : value);
  }
  function mappingRevision(config) {
    return Math.max(0,...Object.values(config).map(c=>Number(c?._mappingRevision)||0));
  }
  async function persistMapping(config) {
    const snapshot=structuredClone(config);
    const revision=Math.max(Date.now(),committedMappingRevision+1,mappingRevision(snapshot)+1);
    for(const c of Object.values(snapshot))c._mappingRevision=revision;
    await setWidgetOption(optionKey,snapshot);
    committedMappingRevision=revision;
    observedMappingSignature=mappingSignature(snapshot);
    return snapshot;
  }
  function receiveMapping(next) {
    if(!next || typeof next!=='object' || Array.isArray(next))return false;
    const revision=mappingRevision(next);
    if(revision<committedMappingRevision)return false;
    const signature=mappingSignature(next);
    if(signature===observedMappingSignature)return false;
    committedMappingRevision=revision;
    observedMappingSignature=signature;
    mappingOptionsRevision++;
    mappingWasSaved=true;
    const normalized=structuredClone(next);
    // Ignore obsolete option keys while keeping the actual Grist columns and values intact.
    const retired = {
      projects: ["PointEtape"],
      streams: ["Volet", "Nature", "Vigilance", "PointEtape", "Ordre"],
      tasks: ["Vigilance", "PointEtape", "Ordre"],
      notes: ["DateSource", "Type"],
      actions: ["ProjetsAssocies", "ChantiersAssocies", "TachesAssociees"],
    };
    for (const [kind, fields] of Object.entries(retired))
      for (const field of fields)
        for (const key of ["fields", "columnRefs", "fieldLabels"])
          if (normalized[kind]?.[key]) delete normalized[kind][key][field];
    reconcileMappingTables(normalized);
    reconcileMappingColumns(normalized);
    if (loaded) reconcileMeetingParticipants(normalized);
    if(mappingSignature(normalized)===mappingSignature(mapping))return false;
    mapping=normalized;
    applyLabels();
    // A configuration echo must not discard the form currently being edited.
    if(!loaded || $("mapping").hidden) {
      draft=structuredClone(mapping);
      if(loaded)mappingUI();
    }
    return true;
  }
  const demo = new URLSearchParams(location.search).has("demo");
  let noteDraftScope = null;
  const noteDrafts = LocalNoteDrafts($("editForm"), $("noteDraftPanel"));
  let meetingComposer = null;
  function message(s, error = false) {
    $("message").textContent = s;
    $("message").classList.toggle("error", error);
  }
  function rows(t) {
    if (Array.isArray(t)) return t;
    return (t?.id || []).map((_, i) =>
      Object.fromEntries(Object.keys(t).map((k) => [k, t[k][i]])),
    );
  }
  function fieldsFor(k) {
    return [...new Set([
      ...schemas[k].fields,
      ...(cfg(k).extraFields || []).map((x) => x.id),
      ...Object.keys(cfg(k).fields || {}),
    ])].filter(field => !window.workspaceDefaults || cfg(k).fields?.[field] !== window.workspaceDefaults.participants);
  }
  function cfg(k) {
    return mapping[k] || { fields: {} };
  }
  let indexedMetadata, columnsByTable;
  function col(k, f) {
    if (indexedMetadata !== meta) {
      indexedMetadata = meta;
      columnsByTable = new Map();
      for (const column of meta) {
        if (!columnsByTable.has(column.table)) columnsByTable.set(column.table, new Map());
        columnsByTable.get(column.table).set(column.colId, column);
      }
    }
    const config = cfg(k);
    return columnsByTable.get(config.table)?.get(config.fields?.[f]);
  }
  function val(k, r, f) {
    return r?.[cfg(k).fields?.[f]] ?? "";
  }
  function progressBaseOne(k) {
    return cfg(k).progressBaseOne !== false;
  }
  function progressNumber(value) {
    if (value == null || String(value).trim() === "") return null;
    const number = Number(String(value).trim().replace(",", "."));
    return Number.isFinite(number) ? number : null;
  }
  function progressPercent(k, r) {
    const number = progressNumber(val(k, r, "Avancement"));
    return number === null ? null : number * (progressBaseOne(k) ? 100 : 1);
  }
  function progressText(percent) {
    return percent.toLocaleString("fr-FR", { maximumFractionDigits: 10 });
  }
  function title(k, r) {
    return (
      displayValue(k, r, "Titre") ||
      displayValue(k, r, "Code") ||
      `Ligne ${r.id}`
    );
  }
  function values(v) {
    return Array.isArray(v)
      ? v.filter((x, i) => !(i === 0 && x === "L"))
      : v === "" || v == null
        ? []
        : [v];
  }
  let trackingIndex;
  function currentTrackingIndex() {
    if (trackingIndex?.data !== data || trackingIndex.mapping !== mapping || trackingIndex.meta !== meta)
      trackingIndex = { data, mapping, meta, tables: new Map(), searchText: new Map() };
    return trackingIndex;
  }
  function addIndexedRow(index, key, row) {
    if (!index.has(key)) index.set(key, []);
    index.get(key).push(row);
  }
  function targetIndex(kind) {
    const { tables } = currentTrackingIndex();
    if (!tables.has(kind)) {
      const byId = new Map(), byCode = new Map(), positions = new Map();
      for (const [position, row] of (data[kind] || []).entries()) {
        addIndexedRow(byId, row.id, row);
        addIndexedRow(byCode, String(val(kind, row, "Code")), row);
        positions.set(row, position);
      }
      tables.set(kind, { byId, byCode, positions });
    }
    return tables.get(kind);
  }
  function targets(k, r, f) {
    const target = links[k]?.[f];
    if (!target) return [];
    const raw = values(val(k, r, f));
    if (!raw.length) return [];
    const entries = raw.flatMap(value =>
      isMultiLink(k, f) && typeof value === "string"
        ? value.split(",").map(part => part.trim())
        : [value],
    );
    const ref = /^Ref(List)?:/.test(col(k, f)?.type || "");
    const { byId, byCode, positions } = targetIndex(target);
    const rows = entries.flatMap(value => (ref ? byId.get(Number(value)) : byCode.get(String(value))) || []);
    if (entries.length === 1) return rows;
    // Preserve table order for multi-value links and legacy duplicate codes.
    return [...new Set(rows)].sort((a, b) => positions.get(a) - positions.get(b));
  }
  function hierarchyRelations() {
    const index = currentTrackingIndex();
    if (!index.relations) {
      const streams = new Map(), tasks = new Map(), actions = new Map();
      const noteActions = new Map(), pointActions = new Map();
      for (const stream of data.streams || [])
        for (const project of targets("streams", stream, "Projet"))
          addIndexedRow(streams, project.id, stream);
      for (const task of data.tasks || [])
        for (const stream of targets("tasks", task, "Chantier"))
          addIndexedRow(tasks, stream.id, task);
      for (const action of data.actions || []) {
        for (const [kind, parent] of actionPlacements(action))
          addIndexedRow(actions, kind + ":" + parent.id, action);
        const points = targets("actions", action, "PointOrigine");
        for (const point of points) addIndexedRow(pointActions, point.id, action);
        if (!points.length)
          for (const note of targets("actions", action, "NoteOrigine"))
            addIndexedRow(noteActions, note.id, action);
      }
      index.relations = { streams, tasks, actions, noteActions, pointActions };
    }
    return index.relations;
  }
  function searchableText(k, r) {
    const index = currentTrackingIndex().searchText;
    if (!index.has(k)) index.set(k, new WeakMap());
    const byRow = index.get(k);
    if (!byRow.has(r))
      byRow.set(r, norm(Object.keys(cfg(k).fields || {}).map(field => displayValue(k, r, field)).join(" ")));
    return byRow.get(r);
  }
  function has(k, r, f, target) {
    return !!target && targets(k, r, f).some((x) => x.id === target.id);
  }
  function linkedProjects(kind, row) {
    if (kind === "projects") return row ? [row] : [];
    if (kind === "streams") return targets(kind, row, "Projet");
    if (kind === "tasks") return [...new Set(targets(kind, row, "Chantier").flatMap(stream => linkedProjects("streams", stream)))];
    if (kind === "actions") {
      const placements = actionPlacements(row);
      return [...new Set(placements.flatMap(([parentKind, parent]) => linkedProjects(parentKind, parent)))];
    }
    const project = projectOf(kind, row);
    return project ? [project] : [];
  }
  function pointProjects(r) {
    const projects = targets("points", r, "Projets");
    for (const stream of targets("points", r, "Chantiers"))
      projects.push(...targets("streams", stream, "Projet"));
    for (const task of targets("points", r, "Taches")) projects.push(...linkedProjects("tasks", task));
    return [...new Map(projects.map((p) => [p.id, p])).values()];
  }
  function actionDirectColumn(kind) {
    const column = col("actions", actionDirectFields[kind]);
    return column && [`Ref:${cfg(kind).table}`, `RefList:${cfg(kind).table}`, "Text"].includes(column.type) ? column : null;
  }
  function multiActionLinks() {
    return Object.keys(actionDirectFields).some(kind => actionDirectColumn(kind)?.type.startsWith("RefList:"));
  }
  function actionMentionField(kind) {
    const column = actionDirectColumn(kind);
    return column && !column.isFormula && /^Ref/.test(column.type) ? actionDirectFields[kind] : null;
  }
  function actionAssociations(row) {
    return Object.entries(actionDirectFields).flatMap(([kind, field]) =>
      actionDirectColumn(kind) ? targets("actions", row, field).map(target => [kind, target]) : []);
  }
  function actionAssociatedWith(kind, row, action) {
    return actionAssociations(action).some(([target, related]) => {
      if (kind === target) return row.id === related.id;
      if (kind === "projects") return linkedProjects(target, related).some(project => project.id === row.id);
      return kind === "streams" && target === "tasks" && has("tasks", related, "Chantier", row);
    });
  }
  function actionPlacements(row) {
    if (!multiActionLinks()) {
      const parent = actionParent(row);
      return parent ? [parent] : [];
    }
    const links = actionAssociations(row);
    // Ancestor cards are redundant when a more specific branch already shows the action.
    return links.filter(([kind, parent]) => !links.some(([target, related]) =>
      (kind === "projects" && target !== "projects" && linkedProjects(target, related).some(project => project.id === parent.id)) ||
      (kind === "streams" && target === "tasks" && has("tasks", related, "Chantier", parent))));
  }
  function actionFollowupProjects(action) {
    let projects = actionAssociations(action).flatMap(([kind, row]) => linkedProjects(kind, row));
    if (!projects.length) {
      const points = targets("actions", action, "PointOrigine");
      projects = points.flatMap(pointProjects);
      if (!projects.length) {
        const meetings = [
          ...targets("actions", action, "NoteOrigine"),
          ...points.flatMap(point => targets("points", point, "NoteOrigine")),
        ];
        projects = meetings.flatMap(noteProjects);
      }
    }
    return [...new Map(projects.map(project => [project.id, project])).values()];
  }
  function noteProjects(note) {
    const all = [...targets("notes", note, "Projet")];
    for (const stream of targets("notes", note, "Chantiers"))
      all.push(...targets("streams", stream, "Projet"));
    for (const task of targets("notes", note, "Taches")) all.push(...linkedProjects("tasks", task));
    return [...new Map(all.map((p) => [p.id, p])).values()];
  }
  function projectOf(k, r) {
    if (k === "points") return pointProjects(r)[0];
    if (k === "projects") return r;
    if (k === "tasks") {
      const s = targets(k, r, "Chantier")[0];
      return s && projectOf("streams", s);
    }
    if (k === "notes") {
      const p = targets(k, r, "Projet")[0];
      if (p) return p;
      const t = targets(k, r, "Taches")[0];
      if (t) return projectOf("tasks", t);
      const s = targets(k, r, "Chantiers")[0];
      if (s) return projectOf("streams", s);
    }
    if (k === "actions") {
      const t = targets(k, r, "Tache")[0];
      if (t) return projectOf("tasks", t);
      const s = targets(k, r, "Chantier")[0];
      if (s) return projectOf("streams", s);
    }
    return targets(k, r, "Projet")[0];
  }
  function dateText(v) {
    if (v === "" || v == null) return "";
    if (typeof v === "number")
      return new Date(v * 1000).toISOString().slice(0, 10);
    return String(v).slice(0, 10);
  }
  function localToday() {
    const now = new Date();
    return [now.getFullYear(), now.getMonth() + 1, now.getDate()]
      .map((value, index) => String(value).padStart(index ? 2 : 4, "0")).join("-");
  }
  function overdue(r) {
    const d = dateText(val("actions", r, "DateFin"));
    return (
      /^\d{4}-\d{2}-\d{2}$/.test(d) &&
      d < localToday() &&
      !closed("actions", r)
    );
  }
  function transformed(k, r) {
    return [true, 1, "true"].includes(val(k, r, "Transforme"));
  }
  function conversionTarget(k, r) {
    const dest = k === "actions" ? "tasks" : k === "tasks" ? "streams" : null;
    const field = k === "actions" ? "ActionOrigine" : "TacheOrigine";
    return dest
      ? (data[dest] || [])
          .filter((x) => has(dest, x, field, r))
          .map((x) => [dest, x])
      : [];
  }
  let conversion = null;
  function conversionPlan(sourceKind, id, parentId) {
    const destKind = sourceKind === "actions" ? "tasks" : "streams",
      parentKind = sourceKind === "actions" ? "streams" : "projects";
    const parentField = sourceKind === "actions" ? "Chantier" : "Projet",
      originField = sourceKind === "actions" ? "ActionOrigine" : "TacheOrigine";
    const source = (data[sourceKind] || []).find((r) => r.id === id),
      parent = (data[parentKind] || []).find((r) => r.id === parentId);
    if (
      !source ||
      inactive(sourceKind, source) ||
      conversionTarget(sourceKind, source).length
    )
      throw Error("Cet élément est absent ou a déjà été transformé.");
    if (!parent || inactive(parentKind, parent))
      throw Error("Choisissez un parent actif pour le nouvel élément.");
    const requireField = (k, f, type) => {
      const m = col(k, f);
      if (cfg(k).fields?.[f] && m && type && m.type !== type)
        throw Error(
          `${schemas[k].label}.${f} est mappé vers ${m.colId} de type ${m.type} ; type attendu : ${type}.`,
        );
      if (m?.isFormula)
        throw Error(
          `${schemas[k].label}.${f} est identifié comme une colonne de formule par Grist. Utilisez une colonne de données modifiable.`,
        );
      if (!cfg(k).fields?.[f] || !m)
        throw Error(
          `Ajoutez et mappez ${schemas[k].label}.${f}${type ? " de type " + type : ""} (modifiable).`,
        );
    };
    requireField(sourceKind, "Transforme", "Bool");
    requireField(destKind, "Titre", "Text");
    for (const f of ["Titre", parentField, originField])
      requireField(destKind, f);
    const nextId = Math.max(0, ...(data[destKind] || []).map((r) => r.id)) + 1;
    let n = 1,
      code;
    const prefix = destKind === "tasks" ? "T" : "C",
      used = new Set(
        (data[destKind] || []).map((r) => String(val(destKind, r, "Code"))),
      );
    do {
      code = prefix + String(n++).padStart(3, "0");
    } while (used.has(code));
    for (const f of [parentField, originField])
      if (!/^(Text|Ref:|RefList:)/.test(col(destKind, f)?.type || ""))
        throw Error("Utilisez une référence Grist ou Texte pour " + f);
    const fields = {
      [cfg(destKind).fields.Titre]: title(sourceKind, source),
    };
    if (col(destKind, "Code")?.type === "Text" && !col(destKind, "Code").isFormula)
      fields[cfg(destKind).fields.Code] = code;
    const requireDestinationCode = () => {
      requireField(destKind, "Code", "Text");
    };
    fields[cfg(destKind).fields[parentField]] = encodeLink(
      destKind,
      parentField,
      parentKind,
      parent,
    );
    fields[cfg(destKind).fields[originField]] = encodeLink(
      destKind,
      originField,
      sourceKind,
      source,
    );
    const skipped = [],
      copied = ["Titre"];
    for (const [from, to] of [
      ["Responsable", "Responsable"],
      ["ResponsableDiPSi", "ResponsableDiPSi"],
      ["DateDebut", "DateDebut"],
      ["DateFin", "DateFin"],
      ["Echeance", "Echeance"],
      ["Statut", "Statut"],
      ["Avancement", "Avancement"],
    ]) {
      const value = val(sourceKind, source, from);
      if (value === "" || value == null) continue;
      const a = col(sourceKind, from),
        b = col(destKind, to);
      let supported = b && !b.isFormula && a?.type === b.type;
      if (supported && b.type === "Choice") {
        let choices = [];
        try {
          choices = JSON.parse(b.widgetOptions || "{}").choices || [];
        } catch {}
        supported = choices.includes(value);
      }
      if (supported) {
        fields[cfg(destKind).fields[to]] =
          from === "Avancement" && progressNumber(value) !== null
            ? (progressNumber(value) *
                (progressBaseOne(sourceKind) ? 100 : 1)) /
              (progressBaseOne(destKind) ? 100 : 1)
            : value;
        copied.push(to);
      } else skipped.push(from);
    }
    if (sourceKind === "actions" && val("actions", source, "Commentaire"))
      skipped.push("Commentaire");
    const newRow = { id: nextId, ...fields },
      updates = [];
    let actionCount = 0,
      contextCount = 0;
    const setLink = (k, r, delta, f, targetKind, targetRow) => {
      requireField(k, f);
      if (targetRow === newRow && col(k, f)?.type === "Text") requireDestinationCode();
      delta[cfg(k).fields[f]] =
        targetRow === newRow && col(k, f)?.type === "Text"
          ? code
          : encodeLink(k, f, targetKind, targetRow);
    };
    if (sourceKind === "tasks") {
      const transverse = multiActionLinks();
      for (const action of data.actions || []) {
        if (transformed("actions", action) || !has("actions", action, "Tache", source)) continue;
        const delta = {};
        setLink("actions", action, delta, "Tache", "tasks", null);
        setLink("actions", action, delta, "Chantier", "streams", newRow);
        if (transverse) {
          const task = col("actions", "Tache"), stream = col("actions", "Chantier");
          if (task.type.startsWith("RefList:"))
            delta[task.colId] = ["L", ...values(action[task.colId]).filter(value => Number(value) !== source.id)];
          if (stream.type.startsWith("RefList:"))
            delta[stream.colId] = ["L", ...new Set([...values(action[stream.colId]), newRow.id])];
          else if (values(action[stream.colId]).some(value => value !== 0 && value !== ""))
            throw Error("Le chantier de « " + title("actions", action) + " » est déjà renseigné. Utilisez une liste de références pour conserver les deux liens.");
        } else if (cfg("actions").fields?.Projet && !col("actions", "Projet")?.isFormula) {
          setLink("actions", action, delta, "Projet", "projects", parent);
        }
        updates.push(["UpdateRecord", cfg("actions").table, action.id, delta]);
        actionCount++;
      }
      for (const k of ["notes", "points"])
        for (const r of data[k] || [])
          if (has(k, r, "Taches", source)) {
            requireField(k, "Taches");
            requireField(k, "Chantiers");
            const delta = {};
            const others = targets(k, r, "Taches").filter(
                (t) => t.id !== source.id,
              ),
              streams = targets(k, r, "Chantiers");
            const encodeList = (f, target, rows) => {
              const m = col(k, f);
              if (m.type.startsWith("RefList:")) {
                if (m.type.split(":")[1] !== cfg(target).table)
                  throw Error("Référence incompatible : " + f);
                return ["L", ...rows.map((r) => r.id)];
              }
              if (m.type !== "Text")
                throw Error(
                  "Utilisez une liste de références ou Texte pour " + f,
                );
              if (rows.includes(newRow)) requireDestinationCode();
              return rows.map((r) => linkValue(target, r, k, f)).join(", ");
            };
            delta[cfg(k).fields.Taches] = encodeList("Taches", "tasks", others);
            delta[cfg(k).fields.Chantiers] = encodeList(
              "Chantiers",
              "streams",
              [...streams, newRow],
            );
            updates.push(["UpdateRecord", cfg(k).table, r.id, delta]);
            contextCount++;
          }
    }
    return {
      destKind,
      parentKind,
      parent,
      source,
      newRow,
      copied,
      skipped,
      actionCount,
      contextCount,
      actions: [
        ["AddRecord", cfg(destKind).table, nextId, fields],
        ...updates,
        [
          "UpdateRecord",
          cfg(sourceKind).table,
          id,
          { [cfg(sourceKind).fields.Transforme]: true },
        ],
      ],
    };
  }
  function previewConversion() {
    $("conversionError").textContent = "";
    $("conversionSubmit").disabled = true;
    try {
      const plan = conversionPlan(
        conversion.k,
        conversion.id,
        Number($("conversionParent").value),
      );
      conversion.plan = plan;
      $("conversionPreview").innerHTML =
        `<p><strong>${esc(title(conversion.k, plan.source))}</strong> deviendra un élément de ${esc(schemas[plan.destKind].label)} sous <strong>${esc(title(plan.parentKind, plan.parent))}</strong>.</p><p>Informations reprises : ${esc(plan.copied.join(", "))}. ${plan.skipped.length ? "Non reprises (conservées dans l’origine) : " + esc(plan.skipped.join(", ")) + "." : ""}</p><p>${plan.actionCount} action(s) et ${plan.contextCount} note(s) / point(s) seront rattachés au nouveau chantier.</p><p>L’origine restera consultable avec la mention « Transformé », hors du suivi actif. Son statut ne sera pas marqué « Fait ». La filiation et l’accès à la réunion seront conservés.</p>`;
      $("conversionSubmit").disabled = false;
    } catch (e) {
      conversion.plan = null;
      $("conversionError").textContent = e.message;
      $("conversionPreview").textContent =
        "Aucune donnée ne sera modifiée tant que la préparation n’est pas complète.";
    }
  }
  async function openConversion(k, id) {
    if (
      !editionEnabled ||
      editing ||
      moving ||
      demo ||
      !["actions", "tasks"].includes(k)
    )
      return;
    conversion = { k, id };
    const parentKind = k === "actions" ? "streams" : "projects";
    $("conversionTitle").textContent =
      k === "actions" ? "Faire évoluer en tâche" : "Faire évoluer en chantier";
    $("conversionParentLabel").textContent =
      k === "actions" ? "Chantier parent" : "Projet parent";
    $("conversionParent").innerHTML = ordered(parentKind)
      .filter((r) => !inactive(parentKind, r))
      .map(
        (r) => `<option value="${r.id}">${esc(title(parentKind, r))}</option>`,
      )
      .join("");
    const source = (data[k] || []).find((r) => r.id === id);
    const currentParent = k === "tasks"
      ? projectOf(k, source)
      : targets("actions", source, "Chantier")[0] ||
        targets("tasks", targets("actions", source, "Tache")[0], "Chantier")[0];
    $("conversionParent").value = currentParent && !inactive(parentKind, currentParent)
      ? String(currentParent.id) : "";
    $("conversionDialog").showModal();
    previewConversion();
  }
  $("conversionParent").onchange = previewConversion;
  $("conversionCancel").onclick = () => {
    if (!moving) $("conversionDialog").close();
  };
  $("conversionDialog").addEventListener("cancel", (e) => {
    if (moving) e.preventDefault();
  });
  $("conversionForm").onsubmit = async (e) => {
    e.preventDefault();
    if (!editionEnabled || moving || editing || !conversion?.plan) return;
    moving = true;
    ++request;
    syncEdition();
    $("conversionSubmit").disabled = true;
    try {
      data = Object.fromEntries(
        await Promise.all(
          Object.keys(schemas).map(async (k) => [
            k,
            cfg(k).table
              ? rows(await grist.docApi.fetchTable(cfg(k).table))
              : [],
          ]),
        ),
      );
      const fresh = conversionPlan(
        conversion.k,
        conversion.id,
        Number($("conversionParent").value),
      );
      if (
        JSON.stringify(fresh.actions) !==
        JSON.stringify(conversion.plan.actions)
      ) {
        previewConversion();
        throw Error(
          "Les données ont changé. Vérifiez l’aperçu actualisé puis confirmez à nouveau.",
        );
      }
      await grist.docApi.applyUserActions(fresh.actions);
      $("conversionDialog").close();
      moving = false;
      await load();
      selectRecord(fresh.destKind, fresh.newRow.id, null);
      message(
        "Transformation enregistrée. L’origine reste consultable depuis le nouvel élément.",
      );
    } catch (err) {
      $("conversionError").textContent =
        "Transformation impossible : " + err.message;
    } finally {
      moving = false;
      syncEdition();
      $("conversionSubmit").disabled = !conversion?.plan;
    }
  };

  function archived(k, r) {
    return [true, 1, "true"].includes(val(k, r, "Archive"));
  }
  function inactive(k, r) {
    return archived(k, r) || transformed(k, r);
  }
  function outlineVisible(k, r) {
    return !transformed(k, r) && (!archived(k, r) || $("showArchived").checked ||
      children(k, r).some(([kind, row]) => !inactive(kind, row) || children(kind, row).length));
  }
  function outlineRows(k, source = data[k] || []) {
    return source
      .filter((r) => outlineVisible(k, r))
      .sort((a, b) => compareTrackingRows(k, a, b));
  }
  let removal = null;
  function removalBlockers(deps, parent) {
    return deps.filter((d) => !parent || d.table !== cfg(parent.k).table || d.id !== parent.id);
  }
  function inferredRemovalParent(kind, row) {
    const field = hierarchyParentField[kind];
    let candidates = [];
    if (field) {
      candidates = targets(kind, row, field).map(parent => [links[kind][field], parent]);
    } else if (kind === "points") {
      candidates = targets(kind, row, "NoteOrigine").map(note => ["notes", note]);
    } else if (kind === "actions") {
      const points = targets(kind, row, "PointOrigine");
      const meetings = targets(kind, row, "NoteOrigine").filter(note =>
        !points.some(point => has("points", point, "NoteOrigine", note)));
      candidates = [...actionPlacements(row), ...points.map(point => ["points", point]), ...meetings.map(note => ["notes", note])];
    }
    if (candidates.length !== 1) return null;
    const [[k, parent]] = candidates;
    return { k, id: parent.id };
  }
  function validateRemovalParent(k, row, parent) {
    if (!parent) return;
    const source = (data[parent.k] || []).find((r) => r.id === parent.id);
    if (!source || !children(parent.k, source).some(([kind, child]) => kind === k && child.id === row.id))
      throw Error("Le rattachement au parent a changé. Fermez puis rouvrez cet aperçu.");
  }
  async function parentLinkRemovalActions(k, row, deps, parent) {
    if (!parent) return [];
    const dep = deps.find((d) => d.table === cfg(parent.k).table && d.id === parent.id);
    if (!dep) return [];
    const source = rows(await grist.docApi.fetchTable(dep.table)).find((r) => r.id === dep.id);
    if (!source) throw Error("Le parent n’existe plus.");
    const fields = {};
    for (const column of dep.cols) {
      const m = meta.find((c) => c.table === dep.table && c.colId === column);
      if (!m) throw Error("La colonne de rattachement n’existe plus.");
      // Reverse-reference formulas recalculate after deletion; never write to a formula.
      if (m.isFormula) continue;
      if (/^RefList:/.test(m.type || ""))
        fields[column] = ["L", ...values(source[column]).filter((id) => Number(id) !== row.id)];
      else if (/^Ref:/.test(m.type || "")) fields[column] = 0;
      else {
        const f = Object.keys(links[parent.k] || {}).find((f) =>
          links[parent.k][f] === k && cfg(parent.k).fields?.[f] === column);
        if (!f) throw Error("Le lien du parent ne peut pas être retiré automatiquement.");
        const remaining = values(source[column]).flatMap((value) =>
          isMultiLink(parent.k, f) && typeof value === "string" ? value.split(",").map((s) => s.trim()) : [value],
        ).filter((value) => String(value) !== String(val(k, row, "Code")));
        fields[column] = Array.isArray(source[column]) ? ["L", ...remaining] : remaining.join(", ");
      }
    }
    return Object.keys(fields).length ? [["UpdateRecord", dep.table, dep.id, fields]] : [];
  }
  async function incomingLinks(k, row) {
    const result = new Map(),
      add = (table, r, col) => {
        const key = table + ":" + r.id;
        if (!result.has(key))
          result.set(key, {
            table,
            id: r.id,
            cols: [],
            title: (() => {
              const kind = Object.keys(schemas).find(
                (x) => cfg(x).table === table,
              );
              return kind ? title(kind, r) : table + " #" + r.id;
            })(),
          });
        if (!result.get(key).cols.includes(col)) result.get(key).cols.push(col);
      };
    const columns = meta.filter(
      (c) =>
        /^Ref(List)?:/.test(c.type || "") &&
        c.type.split(":")[1] === cfg(k).table &&
        !c.table.startsWith("_grist_"),
    );
    const tablesToRead = [...new Set(columns.map((c) => c.table))];
    const raw = Object.fromEntries(
      await Promise.all(
        tablesToRead.map(async (t) => [
          t,
          rows(await grist.docApi.fetchTable(t)),
        ]),
      ),
    );
    for (const c of columns)
      for (const r of raw[c.table])
        if (values(r[c.colId]).some((x) => Number(x) === row.id))
          add(c.table, r, c.colId);
    for (const [kind, fields] of Object.entries(links))
      for (const [f, target] of Object.entries(fields))
        if (target === k && cfg(kind).fields?.[f])
          for (const r of data[kind] || [])
            if (has(kind, r, f, row))
              add(cfg(kind).table, r, cfg(kind).fields[f]);
    return [...result.values()];
  }
  function canWriteArchive(kind) {
    const column = col(kind, "Archive");
    return column?.type === "Bool" && !column.isFormula;
  }

  function projectArchivePlan(projectId, restore = false) {
    const eligible = { projects: new Set([projectId]), streams: new Set(), tasks: new Set() };
    const plan = [];
    function resolved(kind, row, field) {
      const raw = values(val(kind, row, field)).flatMap(value =>
        isMultiLink(kind, field) && typeof value === "string" ? value.split(",").map(token => token.trim()) : [value],
      ).filter(value => value && value !== "0");
      return targets(kind, row, field).length === new Set(raw.map(String)).size;
    }
    for (const [kind, field, parentKind] of [["streams", "Projet", "projects"], ["tasks", "Chantier", "streams"]]) {
      for (const row of data[kind] || []) {
        const parents = targets(kind, row, field);
        if (parents.length !== 1 || !eligible[parentKind].has(parents[0].id) ||
          !resolved(kind, row, field) || transformed(kind, row)) continue;
        eligible[kind].add(row.id);
        if (archived(kind, row) === restore && canWriteArchive(kind)) plan.push([cfg(kind).table, row.id, col(kind, "Archive").colId]);
      }
    }
    if (canWriteArchive("actions")) for (const row of data.actions || []) {
      if (transformed("actions", row) || archived("actions", row) !== restore ||
        !Object.keys(links.actions).every(field => resolved("actions", row, field))) continue;
      const placements = actionPlacements(row);
      if (placements.length !== 1 || !placements.every(([kind, parent]) => eligible[kind].has(parent.id))) continue;
      if (Object.entries(actionDirectFields).some(([kind, field]) =>
        targets("actions", row, field).some(parent => !eligible[kind].has(parent.id)))) continue;
      const points = targets("actions", row, "PointOrigine");
      const meetings = [...targets("actions", row, "NoteOrigine"), ...points.flatMap(point => targets("points", point, "NoteOrigine"))];
      if (points.some(point => ["Projets", "Chantiers", "Taches", "NoteOrigine"].some(field => !resolved("points", point, field))) ||
        meetings.some(note => ["Projet", "Chantiers", "Taches"].some(field => !resolved("notes", note, field)))) continue;
      const relatedProjects = [...points.flatMap(pointProjects), ...meetings.flatMap(noteProjects)];
      if (relatedProjects.some(project => project.id !== projectId)) continue;
      plan.push([cfg("actions").table, row.id, col("actions", "Archive").colId]);
    }
    return plan;
  }

  async function refreshRemovalData() {
    await refreshMetadata();
    data = Object.fromEntries(await Promise.all(Object.keys(schemas).map(async kind => [
      kind, cfg(kind).table ? rows(await grist.docApi.fetchTable(cfg(kind).table)) : [],
    ])));
  }

  async function openRemoval(k, id, mode, parent = null) {
    if (!editionEnabled || editing || moving || demo || mode === "archive" && k !== "projects") return;
    const operation = { k, id, mode, parent };
    removal = operation;
    $("removalTitle").textContent =
      mode === "delete"
        ? "Supprimer un élément"
        : mode === "restore"
          ? "Restaurer un élément"
          : "Archiver un élément";
    $("removalError").textContent = "";
    $("removalPreview").textContent = "Vérification des liens…";
    $("removalSubmit").disabled = true;
    $("removalConfirm").checked = false;
    $("archiveDescendantsOption").hidden = true;
    $("archiveDescendants").checked = false;
    $("removalDialog").showModal();
    try {
      await refreshRemovalData();
      const row = (data[k] || []).find((r) => r.id === id);
      if (!row) throw Error("Cet élément n’existe plus.");
      const deps = await incomingLinks(k, row);
      validateRemovalParent(k, row, parent);
      if (removal !== operation || !$("removalDialog").open) return;
      if (mode === "delete") parent ||= inferredRemovalParent(k, row);
      removal.effectiveParent = parent;
      removal.row = structuredClone(row);
      removal.deps = deps;
      removal.blockers = removalBlockers(deps, parent);
      const multipleParents = hasMultipleParents(k, row);
      const verb =
        mode === "delete"
          ? "Supprimer"
          : mode === "restore"
            ? "Restaurer"
            : "Archiver";
      $("removalPreview").innerHTML =
        `<p><strong>${esc(title(k, row))}</strong></p><p>${deps.length} élément(s) référencent cette ligne.</p>${deps.length ? "<ul>" + deps.map((d) => `<li>${esc(d.title)} — ${esc(d.table)} (${esc(d.cols.join(", "))})</li>`).join("") + "</ul>" : ""}${mode === "delete" && multipleParents ? "<p>Cet élément est rattaché à plusieurs parents.</p>" : ""}<p>${mode === "delete" ? (removal.blockers.length || multipleParents ? "Suppression bloquée : réaffectez ou retirez ces liens auparavant." : "Seule cette ligne sera supprimée définitivement. Aucun autre élément ne sera supprimé." + (parent && deps.length ? " Seul le parent direct référence cet élément. Son lien sera retiré et ses formules seront recalculées." : "")) : mode === "restore" ? "Cet élément réapparaîtra dans le suivi actif." : "Les données et les liens seront conservés."}</p>`;
      $("removalSubmit").textContent = verb;
      if (mode === "delete" && (removal.blockers.length || multipleParents)) return;
      if (mode !== "delete") {
        const m = col(k, "Archive");
        if (!m || m.type !== "Bool" || m.isFormula)
          throw Error(
            `Ajoutez et mappez ${schemas[k].label}.Archive : colonne de données Booléen / Case à cocher.`,
          );
        if (transformed(k, row))
          throw Error(
            "Une origine transformée ne se restaure pas comme un élément actif.",
          );
      }
      if (mode !== "delete") operation.archiveTarget = [cfg(k).table, col(k, "Archive").colId];
      if (k === "projects" && (mode === "archive" || mode === "restore")) {
        operation.descendants = projectArchivePlan(id, mode === "restore");
        const count = operation.descendants.length;
        $("archiveDescendantsOption").hidden = !count;
        $("archiveDescendantsOption").querySelector("span").textContent =
          mode === "restore" ? `Restaurer aussi les sous-éléments archivés de ce projet (${count}), y compris ceux archivés auparavant` :
          `Archiver aussi les sous-éléments de ce projet (${count})`;
      }
      $("removalSubmit").disabled = false;
    } catch (err) {
      $("removalError").textContent = err.message;
    }
  }
  $("removalCancel").onclick = () => {
    if (!moving) {
      removal = null;
      $("removalDialog").close();
    }
  };
  $("removalDialog").addEventListener("cancel", (e) => {
    if (moving) e.preventDefault();
    else removal = null;
  });
  $("removalForm").onsubmit = async (e) => {
    e.preventDefault();
    if (
      !editionEnabled ||
      editing ||
      moving ||
      !removal?.row ||
      !$("removalConfirm").checked
    )
      return;
    moving = true;
    syncEdition();
    $("removalSubmit").disabled = true;
    ++request;
    try {
      const { k, id, mode, parent } = removal;
      if (mode === "delete") {
        const fresh = rows(await grist.docApi.fetchTable(cfg(k).table)).find(
          (r) => r.id === id,
        );
        if (!fresh) throw Error("Cette ligne n’existe plus.");
        if (JSON.stringify(fresh) !== JSON.stringify(removal.row))
          throw Error(
            "La ligne a changé. Fermez puis rouvrez cet aperçu avant de confirmer.",
          );
        // Refresh mapped text links as well as native Grist references before deleting.
        await refreshRemovalData();
        validateRemovalParent(k, fresh, parent);
        if (hasMultipleParents(k, fresh)) throw Error("Cet élément est rattaché à plusieurs parents.");
        const deps = await incomingLinks(k, fresh);
        const currentParent = parent || inferredRemovalParent(k, fresh);
        const previousParent = removal.effectiveParent;
        if (currentParent?.k !== previousParent?.k || currentParent?.id !== previousParent?.id)
          throw Error("Le rattachement au parent a changé. Fermez puis rouvrez cet aperçu.");
        removal.blockers = removalBlockers(deps, currentParent);
        if (removal.blockers.length)
          throw Error(
            "Des liens référencent encore cet élément. Fermez puis rouvrez cet aperçu pour les consulter.",
          );
        await grist.docApi.applyUserActions([
          ...await parentLinkRemovalActions(k, fresh, deps, currentParent),
          ["RemoveRecord", cfg(k).table, id],
        ]);
        if (selection?.k === k && selection.id === id) selection = null;
      } else {
        const archive = mode === "archive";
        const includeDescendants = k === "projects" && $("archiveDescendants").checked;
        await refreshRemovalData();
        const fresh = (data[k] || []).find(row => row.id === id);
        if (!fresh || !canWriteArchive(k) || transformed(k, fresh) || archived(k, fresh) === archive ||
          removal.archiveTarget[0] !== cfg(k).table || removal.archiveTarget[1] !== col(k, "Archive").colId)
          throw Error("L’état ou le mapping a changé. Fermez puis rouvrez cet aperçu.");
        const descendants = includeDescendants ? projectArchivePlan(id, !archive) : [];
        if (includeDescendants && JSON.stringify(descendants) !== JSON.stringify(removal.descendants))
          throw Error("Les sous-éléments concernés ont changé. Fermez puis rouvrez cet aperçu.");
        await grist.docApi.applyUserActions([
          ["UpdateRecord", cfg(k).table, id, { [col(k, "Archive").colId]: archive }],
          ...descendants.map(([table, rowId, column]) => ["UpdateRecord", table, rowId, { [column]: archive }]),
        ]);
      }
      $("removalDialog").close();
      moving = false;
      await load();
      message(
        mode === "delete"
          ? "Élément supprimé."
          : mode === "restore"
            ? "Élément restauré."
            : "Élément archivé.",
      );
    } catch (err) {
      $("removalError").textContent = "Opération impossible : " + err.message;
    } finally {
      moving = false;
      syncEdition();
      $("removalSubmit").disabled =
        removal.mode === "delete" && removal.blockers?.length > 0;
    }
  };

  let hierarchySort = HierarchySort.normalize(),
    sortDescriptors = new Map();
  function sortColumn(kind, name) {
    const direct = cfg(kind).fields?.[name];
    if (direct) return direct;
    return Object.values(cfg(kind).fields || {}).find((id) => {
      const names = [name === "Priorite" ? "priority" : "order", norm(name)];
      return (
        names.includes(norm(id)) ||
        names.includes(
          norm(
            meta.find((m) => m.table === cfg(kind).table && m.colId === id)
              ?.label,
          ),
        ) ||
        (cfg(kind).extraFields || []).some(
          (f) =>
            cfg(kind).fields?.[f.id] === id && names.includes(norm(f.label)),
        )
      );
    });
  }
  function sortDescriptor(kind, row) {
    const key = kind + ":" + row.id;
    if (sortDescriptors.has(key)) return sortDescriptors.get(key);
    const children = [];
    const childKind =
      kind === "projects" ? "streams" : kind === "streams" ? "tasks" : null;
    const relations = hierarchyRelations();
    if (childKind)
      for (const child of relations[childKind].get(row.id) || [])
        if (!inactive(childKind, child)) children.push(sortDescriptor(childKind, child));
    for (const action of relations.actions.get(key) || [])
      if (!inactive("actions", action)) children.push(sortDescriptor("actions", action));
    const dates = (field) =>
      children.map((c) => c[field]).filter((v) => v !== null);
    const ends = dates("end"),
      starts = dates("start"),
      priorityCol = sortColumn(kind, "Priorite");
    let choices = [];
    try {
      choices =
        JSON.parse(
          meta.find(
            (m) => m.table === cfg(kind).table && m.colId === priorityCol,
          )?.widgetOptions || "{}",
        ).choices || [];
    } catch {}
    const descriptor = {
      id: row.id,
      title: title(kind, row),
      start:
        HierarchySort.date(val(kind, row, "DateDebut")) ??
        (starts.length ? Math.min(...starts) : null),
      end:
        HierarchySort.date(val(kind, row, "DateFin")) ??
        (ends.length ? Math.max(...ends) : null),
      manual: row[sortColumn(kind, "Ordre")] ?? row.manualSort ?? row.id,
      priority: HierarchySort.priority(row[priorityCol], choices),
    };
    sortDescriptors.set(key, descriptor);
    return descriptor;
  }
  function sortUI() {
    for (const [id, scope] of [
      ["trackingProjectSort", "projects"],
      ["trackingChildSort", "children"],
    ]) {
      const select = $(id);
      select.innerHTML = HierarchySort.options
        .map(
          ([key, label]) =>
            `<option value="${key}" ${key === "priority" && !(scope === "projects" ? ["projects"] : ["streams", "tasks", "actions"]).some((kind) => sortColumn(kind, "Priorite")) ? "disabled" : ""}>${label}</option>`,
        )
        .join("");
      select.value = hierarchySort[scope];
    }
  }
  for (const [id, scope] of [
    ["trackingProjectSort", "projects"],
    ["trackingChildSort", "children"],
  ])
    $(id).onchange = async () => {
      hierarchySort = { ...hierarchySort, [scope]: $(id).value };
      render();
      if (!demo) await setWidgetOption(HierarchySort.key, hierarchySort);
    };
  function compareTrackingRows(k, a, b) {
    if (k === "notes")
      return dateText(val(k, b, "Date")).localeCompare(
        dateText(val(k, a, "Date")),
      );
    if (["projects", "streams", "tasks", "actions"].includes(k))
      return HierarchySort.compare(
        sortDescriptor(k, a),
        sortDescriptor(k, b),
        hierarchySort[k === "projects" ? "projects" : "children"],
      );
    return (
      Number(val(k, a, "Ordre") || a.id) - Number(val(k, b, "Ordre") || b.id)
    );
  }
  const activityColumnNames = new Set([
    "created", "createdat", "creationdate", "datecreation", "datedecreation", "dateetheuredecreation", "cree", "creele",
    "modified", "modifiedat", "updated", "updatedat", "lastupdated", "lastupdatedat", "lastmodified", "lastmodifiedat",
    "modificationdate", "datemodification", "datedemodification", "datededernieremodification", "dateetheuredemodification",
    "datemiseajour", "datedemiseajour", "dernieremodification", "dernieremiseajour", "modifie", "modifiele", "misajourle",
  ]);
  function activityFor(kind, includeDates = false) {
    const table = cfg(kind).table;
    const activityColumns = meta.filter(column => column.table === table &&
      (includeDates && column.type === "Date" || /^(?:DateTime(?::.*)?|Text)$/.test(column.type)) &&
      [column.colId, column.label].some(name => activityColumnNames.has(norm(name))));
    return row => activityColumns.reduce((latest, column) => {
      const value = row?.[column.colId];
      if (!includeDates && column.type === "Text" && !/\d{1,2}:\d{2}/.test(value)) return latest;
      return Math.max(latest, HierarchySort.date(value) ?? -Infinity);
    }, -Infinity);
  }
  const activityFormat = new Intl.DateTimeFormat("fr-FR", { dateStyle: "short", timeStyle: "short" });
  function activityLabel(timestamp) {
    return Math.abs(timestamp) <= 8.64e15 ? activityFormat.format(timestamp) : "";
  }
  function chronologicalCards(kind, source) {
    const activity = activityFor(kind, true);
    const date = (row, field) => {
      const value = dateText(val(kind, row, field));
      return /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : "";
    };
    return source.map(row => ({
      row,
      day: kind === "notes" ? date(row, "Date") : date(row, "DateFin") || date(row, "DateDebut"),
      activity: activity(row),
    })).sort((a, b) => b.day.localeCompare(a.day) || b.activity - a.activity || b.row.id - a.row.id)
      .map(item => item.row);
  }
  function ordered(k, source = data[k] || []) {
    return source
      .filter(
        (r) =>
          !transformed(k, r) && (!archived(k, r) || $("showArchived").checked),
      )
      .sort((a, b) => compareTrackingRows(k, a, b));
  }
  function matchesProjectFilter(k, r) {
    const selected = quickChoice("projectFilter");
    if (!selected.length) return true;
    if (k === "notes" || k === "points") {
      const projects = k === "notes" ? noteProjects(r) : pointProjects(r);
      return projects.some(project => selected.includes(String(project.id)));
    }
    const projects = k === "actions" ? actionFollowupProjects(r) : linkedProjects(k, r);
    return projects.some(project => selected.includes(String(project.id)));
  }
  function matches(k, r) {
    const o = quickChoice("ownerFilter"),
      s = quickChoice("statusFilter"),
      q = treeSearch;
    return (
      nativeMatch(k, r) &&
      advancedMatch(k, r) &&
      (!archived(k, r) || $("showArchived").checked) &&
      statusVisible(k, r) &&
      matchesProjectFilter(k, r) &&
      (!o.length ||
        ownerOptions(k, r).some(([id]) => o.includes(id))) &&
      (!s.length ||
        filterValues(k, r, k === "notes" ? "Etat" : "Statut").some((v) =>
          s.includes(v),
        )) &&
      (!q || searchableText(k, r).includes(q)) &&
      (view !== "actions" ||
        ((!$("unlinked").checked ||
          (!targets(k, r, "Projet").length &&
            !targets(k, r, "Chantier").length &&
            !targets(k, r, "Tache").length)) &&
          (!$("overdue").checked || overdue(r))))
    );
  }
  const kindLabels = {
    projects: "Projet",
    streams: "Chantier",
    tasks: "Tâche",
    actions: "Action",
    notes: "Note / réunion",
    points: "Point de discussion",
  };
  const defaultKindNames = { ...kindLabels };
  function meetingOrigin(kind, row) {
    const note = targets(kind, row, "NoteOrigine")[0] ||
      (kind === "actions" && targets(kind, row, "PointOrigine").flatMap(point => targets("points", point, "NoteOrigine"))[0]);
    if (note) return { id: note.id, title: title("notes", note), date: dateText(val("notes", note, "Date")), note };
    return window.workspaceMeetingMetadata?.read(row) || null;
  }
  function meetingOriginDate(origin) {
    return (/^\d{4}-\d{2}-\d{2}$/.test(origin.date) ? origin.date.split("-").reverse().join("/") : origin.date) ||
      "Date non renseignée";
  }
  function meetingOriginLabel(origin) {
    return origin ? (origin.title || "Réunion") + " · " + meetingOriginDate(origin) : "Réunion d’origine non renseignée";
  }
  function cardFacts(k, r, rich = true, showActionProjects = false) {
    const facts = [];
    const add = (f, value, label) => {
      if (value !== "" && value != null) {
        const text = String(value).replace(/\s+/g, " ");
        value = text.length > 160 ? text.slice(0, 157) + "…" : text;
        facts.push(
          `<span><span class="card-field-label">${esc(label || fieldLabel(k, f))} :</span> ${esc(value)}</span>`,
        );
      }
    };
    const dateValue = (f) => {
      const raw = val(k, r, f);
      if (raw === "" || raw == null) return "";
      const iso = dateText(raw);
      return /^\d{4}-\d{2}-\d{2}$/.test(iso)
        ? iso.split("-").reverse().join("/")
        : iso;
    };
    add("Responsable", displayValue(k, r, "Responsable"));
    add("ResponsableDiPSi", displayValue(k, r, "ResponsableDiPSi"));
    if (showActionProjects) {
      const projects = actionFollowupProjects(r);
      add("Projet", projects.map(project => title("projects", project)).join(", "), projects.length > 1 ? "Projets" : kindLabels.projects);
    }
    add("Date", dateValue("Date"));
    add(
      "DateDebut",
      rich ? dateValue("DateDebut") : "",
      cfg(k).fieldLabels?.DateDebut || "Date de début",
    );
    add(
      "DateFin",
      dateValue("DateFin"),
      cfg(k).fieldLabels?.DateFin || "Date de fin",
    );
    add(
      "Echeance",
      displayValue(k, r, "Echeance"),
      cfg(k).fieldLabels?.Echeance || "Échéance",
    );
    add("Statut", displayValue(k, r, "Statut"));
    add("Etat", displayValue(k, r, "Etat"));
    if (rich)
      for (const extra of cfg(k).extraFields || [])
        if (extra.showInCard !== false)
          add(extra.id, displayValue(k, r, extra.id));
    const percent = progressPercent(k, r);
    if (rich && percent !== null) {
      facts.push(
        `<span class="card-progress"><span><span class="card-field-label">${esc(fieldLabel(k, "Avancement"))} :</span> ${progressText(percent)} %</span><progress max="100" value="${Math.max(0, Math.min(100, percent))}" aria-label="${esc(fieldLabel(k, "Avancement"))} : ${progressText(percent)} %"></progress></span>`,
      );
    }
    if (rich && k === "notes")
      for (const field of ["ParticipantsInternes", "ParticipantsExternes"])
        add(field, displayValue(k, r, field));
    if (k === "actions" && overdue(r))
      facts.push('<span class="badge late">Échéance : en retard</span>');
    let html = facts.length
      ? '<span class="card-facts">' +
        facts.join(
          '<span class="fact-separator" aria-hidden="true">; </span>',
        ) +
        "</span>"
      : "";
    if (rich) {
      const f = [
        "Decision",
        "Commentaire",
        ...(["notes", "points"].includes(k) ? ["Contenu"] : []),
      ].find((f) => displayValue(k, r, f));
      if (f) {
        const text = displayValue(k, r, f).replace(/\s+/g, " ");
        html += `<small class="card-excerpt"><span class="card-field-label">${esc(cfg(k).fieldLabels?.[f] || { Decision: "Décision", Contenu: "Notes" }[f] || fieldLabel(k, f))} :</span> ${esc(text.length > 160 ? text.slice(0, 157) + "…" : text)}</small>`;
      }
    }
    return html;
  }
  function item(k, r, level = 0, rich = false, showActionProjects = false) {
    const origin = k === "points" || k === "actions" ? meetingOrigin(k, r) : null;
    const labelledContext = origin ? "Réunion : " + (origin.title || "Réunion") + " ; Date : " + meetingOriginDate(origin) : "Réunion : non renseignée";
    return `<button class="item ${rich ? "compact-card" : ""} level${level} ${selection?.k === k && selection.id === r.id ? "selected" : ""}" data-kind="${k}" data-id="${r.id}"><span class="item-kind">${kindLabels[k]}</span><strong>${esc(title(k, r))}</strong>${k === "points" || origin ? `<small class="point-origin">${esc(labelledContext)}</small>` : ""}${archived(k, r) ? '<span class="badge">État : Archivé</span>' : ""}${transformed(k, r) ? '<span class="badge">État : Transformé</span>' : ""}${cardFacts(k, r, rich, showActionProjects)}</button>`;
  }
  function filterOptions() {
    scopeAllowed = new WeakMap();
    const labelKind = view === "projects" ? "streams" : view;
    $("ownerFilterLabel").textContent = fieldLabel(labelKind, "Responsable");
    $("statusFilterLabel").textContent = fieldLabel(
      labelKind,
      view === "notes" ? "Etat" : "Statut",
    );
    const k = view === "projects" ? "streams" : view;
    const kinds =
      view === "notes"
        ? ["notes", "points", "actions"]
        : ["projects", "streams", "tasks", "actions"];
    const scope = kinds.flatMap((kind) =>
      (data[kind] || [])
        .filter((row) => nativeMatch(kind, row) && !inactive(kind, row))
        .map((row) => [kind, row]),
    );
    for (const [id, opts] of [
      [
        "projectFilter",
        outlineRows("projects")
          .filter((r) => ['notes','actions'].includes(view)&&['projects','streams','tasks'].includes(nativeKind()) || nativeMatch("projects", r))
          .map((r) => [r.id, title("projects", r)]),
      ],
      [
        "ownerFilter",
        [...new Map(scope.flatMap(([kind, row]) =>
          view === "projects" && kind === "actions" && !actionPlacements(row).length ? [] : ownerOptions(kind, row))).entries()]
          .sort((a, b) => a[1].localeCompare(b[1], "fr", {numeric:true})),
      ],
      [
        "statusFilter",
        [
          ...new Set(
            scope
              .flatMap(([kind, row]) =>
                filterValues(kind, row, kind === "notes" ? "Etat" : "Statut"),
              )
              .filter(Boolean),
          ),
        ]
          .sort()
          .map((v) => [v, v]),
      ],
    ]) {
      const valid = new Set(opts.map(([v]) => String(v)));
      quickSelections[id] = quickChoice(id).filter((v) => valid.has(v));
      const selected = quickChoice(id);
      $(id).innerHTML =
        '<option value="">Tous</option>' +
        opts
          .map(([v, l]) => `<option value="${esc(v)}">${esc(l)}</option>`)
          .join("") +
        (selected.length > 1
          ? `<option value="__multiple__">${selected.length} choix sélectionnés</option>`
          : "");
      $(id).value = selected.length > 1 ? "__multiple__" : selected[0] || "";
      quickUI(id, opts);
    }
  }
  function actionParent(r) {
    const task = targets("actions", r, "Tache")[0];
    if (task) return ["tasks", task];
    const stream = targets("actions", r, "Chantier")[0];
    if (stream) return ["streams", stream];
    const project = targets("actions", r, "Projet")[0];
    return project ? ["projects", project] : null;
  }
  function children(k, r) {
    const result = [];
    const relations = hierarchyRelations();
    if (k === "projects")
      result.push(...outlineRows("streams", relations.streams.get(r.id) || []).map(row => ["streams", row]));
    if (k === "streams")
      result.push(...outlineRows("tasks", relations.tasks.get(r.id) || []).map(row => ["tasks", row]));
    if (["projects", "streams", "tasks"].includes(k))
      result.push(...ordered("actions", relations.actions.get(k + ":" + r.id) || []).map(row => ["actions", row]));
    if (k === "notes")
      result.push(...outlineRows("points")
        .filter(point => meetingContainsPoint(r, point))
        .map(point => ["points", point]));
    const actions = k === "points" ? relations.pointActions.get(r.id) :
      k === "notes" ? relations.noteActions.get(r.id) : null;
    for (const action of actions || [])
      if (!archived("actions", action) || $("showArchived").checked)
        result.push(["actions", action]);
    return result;
  }
  function tree(k, r, filtered = false) {
    const hierarchy = ["projects", "streams", "tasks"].includes(k);
    const filterByOwner = filtered && projectOwnerFilterActive();
    if (filtered) {
      if (!nativeMatch(k, r)) return null;
      // A shared action can match the filter even under an excluded branch.
      if (hierarchy && !matchesProjectFilter(k, r)) return null;
    }
    const kids = children(k, r)
      .map(([kind, row]) => tree(kind, row, filtered))
      .filter(Boolean);
    if (filterByOwner) kids.sort((a, b) => a.k === b.k ? Number(b.ownerMatch) - Number(a.ownerMatch) : 0);
    const visible = !filtered || matches(k, r);
    return visible ||
      kids.length ||
      (filtered &&
        !filterByOwner &&
        editionEnabled &&
        hierarchy &&
        statusVisible(k, r) &&
        !norm($("search").value) &&
        advancedMatch(k, r))
      ? { k, r, kids, ownerMatch: filterByOwner && visible }
      : null;
  }
  function ownerBranches(roots) {
    const groups = new Map([
      ["projects", []], ["streams", []], ["tasks", []], ["actions", []],
    ]);
    function split(node) {
      if (node.ownerMatch) return new Map([[node.k, node]]);
      const byKind = new Map();
      for (const child of node.kids) {
        for (const [kind, part] of split(child)) {
          if (!byKind.has(kind)) byKind.set(kind, { ...node, kids: [] });
          byKind.get(kind).kids.push(part);
        }
      }
      return byKind;
    }
    for (const root of roots) {
      for (const [kind, part] of split(root)) groups.get(kind).push(part);
    }
    const labels = { projects: "Projets", streams: "Chantiers", tasks: "Tâches", actions: "Actions rattachées" };
    return [...groups].map(([kind, nodes]) => nodes.length
      ? `<section class="owner-results" data-owner-group="${kind}"><h3>${esc(cfg(kind).label || labels[kind])}</h3>${nodes.map(node => branch(node, "left-owner-" + kind)).join("")}</section>`
      : "").join("");
  }
  function quickFieldSupported(field, column) {
    return field === "Avancement" ? /^(Numeric|Int)$/.test(column?.type || "") :
      ["Statut", "Etat"].includes(field) && (/^(Text|Choice)$/.test(column?.type || "") || field === "Statut" && !!statusCatalog(column));
  }
  function quickFieldEditable(field, column) {
    return quickFieldSupported(field, column) && !column.isFormula;
  }
  function branch(node, context, parent = null) {
    if (!node) return "";
    const { k, r, kids, ownerMatch } = node,
      key = `${context}:${k}:${r.id}`;
    const reading = k === "points" && context.startsWith("right-") ? pointReading(r) : "";
    const expandable = kids.length || reading;
    if (!knownBranches.has(key)) {
      knownBranches.add(key);
      if (!(context === "right-meeting-points" && k === "notes") && !context.startsWith("left-owner-") &&
        (context.startsWith("right-") || context.startsWith("left-")))
        folded.add(key);
    }
    const open = !foldState(key).has(key);
    const transverse = k === "actions" && multiActionLinks();
    const movable = ["streams", "tasks", "actions"].includes(k) && !inactive(k, r) && !transverse;
    const leftActions = context.startsWith("left-") && ["projects", "streams", "tasks", "actions"].includes(k) && !inactive(k, r);
    const remove = editionEnabled && !transverse && (leftActions || (movable && ["right-dependents", "right-actions"].includes(context) && parent))
      ? `<button type="button" class="dependent-delete" data-removal="delete" data-removal-kind="${k}" data-removal-id="${r.id}" ${parent ? `data-parent-kind="${parent.k}" data-parent-id="${parent.r.id}"` : ""} aria-label="Supprimer ${esc(title(k, r))}" title="Supprimer cet élément"><svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M9 6V4h6v2M5 6l1 14h12l1-14M10 10v6M14 10v6"/></svg></button>`
      : "";
    const moveLabel = transverse || hasParentList(k) ? "Modifier les rattachements" : "Déplacer";
    const move = editionEnabled && (movable || transverse && !inactive(k, r))
      ? `<button class="move-button" type="button" data-move-kind="${k}" data-move-id="${r.id}" aria-label="${moveLabel} ${esc(title(k, r))}" title="${moveLabel}"><svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 20 20 4M7 4h13v13"/></svg></button>`
      : "";
    const quickButtons = remove || move && transverse && (leftActions || context === "right-actions") ? `<div class="card-quick-actions">${move || '<button type="button" class="move-button" disabled aria-label="Déplacement non applicable" title="Ce niveau n’a pas de parent à réaffecter"><svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 20 20 4M7 4h13v13"/></svg></button>'}${remove || (transverse ? '<span aria-hidden="true"></span>' : "")}${["Avancement", "Statut"].map((field) => {
      const enabled = quickFieldEditable(field, col(k, field));
      return `<button type="button" class="card-quick-button" data-quick-field="${field}" data-quick-kind="${k}" data-quick-id="${r.id}" ${enabled ? "" : "disabled"} aria-label="Modifier ${field === "Statut" ? "le statut" : "l’avancement"} de ${esc(title(k, r))}" title="${field}${enabled ? "" : " : champ non mappé, calculé ou non modifiable"}">${field === "Avancement" ? '<span aria-hidden="true">%</span>' : '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M9 6h12M9 12h12M9 18h12M3 6h2M3 12h2M3 18h2"/></svg>'}</button>`;
    }).join("")}</div>` : move;
    return `<div class="tree-node" data-tree-kind="${k}" data-tree-id="${r.id}"><div class="tree-row" data-drop-kind="${k}" data-drop-id="${r.id}" ${ownerMatch ? "data-owner-match" : ""} ${movable && !hasMultipleParents(k, r) ? `draggable="${editionEnabled && !editing && !moving && !demo}" data-drag-kind="${k}" data-drag-id="${r.id}"` : ""}>${expandable ? `<button class="fold" type="button" data-fold="${key}" aria-expanded="${open}" aria-label="${open ? "Plier" : "Déplier"} ${esc(title(k, r))}">${open ? "▾" : "▸"}</button>` : '<span class="fold-spacer"></span>'}${item(k, r, 0, context.startsWith("left-"), k === "actions" && context === "left-actions")}${quickButtons}</div>${expandable ? `<div class="tree-children" ${open ? "" : "hidden"}>${kids.map((n) => branch(n, context, { k, r })).join("")}${reading}</div>` : ""}</div>`;
  }
  let quickUpdate = null;
  function openQuickUpdate(k, id, field) {
    if (!editionEnabled || editing || moving || demo) return;
    const row = (data[k] || []).find(r => r.id === id), m = col(k, field);
    if (!row || inactive(k, row) || !quickFieldEditable(field, m)) return;
    let choices;
    const catalog = field === "Statut" ? statusCatalog(m) : null;
    if (field === "Avancement") choices = [0, 25, 50, 75, 100];
    else if (catalog) choices = [0, ...catalog.keys()];
    else {
      if (m.type === "Choice") {
        try { choices = JSON.parse(m.widgetOptions || "{}").choices || []; } catch { choices = []; }
      } else choices = [...new Set((data[k] || []).map(r => val(k, r, field)).filter(Boolean))];
      choices = [...new Set(["", ...choices, val(k, row, field)])];
    }
    quickUpdate = { k, id, field, column: m.colId, type: m.type, before: structuredClone(val(k, row, field)), choices };
    $("quickUpdateTitle").textContent = field === "Avancement" ? "Modifier l’avancement" : "Modifier le statut";
    $("quickUpdateItem").textContent = title(k, row);
    $("quickUpdateError").textContent = "";
    $("quickUpdateChoices").innerHTML = choices.map((v, i) => {
      const entry = catalog?.get(v);
      const current = field === "Avancement" ? progressPercent(k, row) === v : val(k, row, field) === v;
      return `<button type="button" data-quick-choice="${i}" aria-pressed="${current}">${esc(entry?.label || (field === "Avancement" ? v + " %" : v || "Non renseigné"))}</button>`;
    }).join("");
    $("quickUpdateDialog").showModal();
  }
  $("quickUpdateClose").onclick = () => { if (!moving) $("quickUpdateDialog").close(); };
  $("quickUpdateDialog").addEventListener("cancel", e => { if (moving) e.preventDefault(); });
  $("quickUpdateChoices").onclick = async event => {
    const button = event.target.closest("[data-quick-choice]");
    if (!button || !quickUpdate || !editionEnabled || editing || moving) return;
    const q = quickUpdate;
    moving = true;
    syncEdition();
    $("quickUpdateChoices").querySelectorAll("button").forEach(b => b.disabled = true);
    try {
      await refreshMetadata();
      const m = col(q.k, q.field);
      if (!quickFieldEditable(q.field, m) || (m.colId !== q.column || m.type !== q.type))
        throw Error("Le mapping ou la nature du champ a changé. Fermez puis rouvrez ce choix.");
      const fresh = rows(await grist.docApi.fetchTable(mappedTableId(q.k))).find(r => r.id === q.id);
      if (!fresh || inactive(q.k, fresh)) throw Error("Cet élément n’est plus actif.");
      if (JSON.stringify(val(q.k, fresh, q.field)) !== JSON.stringify(q.before))
        throw Error("La valeur a changé entre-temps. Fermez puis rouvrez ce choix.");
      const selected = q.choices[Number(button.dataset.quickChoice)];
      if (q.field !== "Avancement" && m.type === "Choice" && selected && selected !== q.before &&
          !(JSON.parse(m.widgetOptions || "{}").choices || []).includes(selected))
        throw Error("Ce statut n’est plus proposé par Grist.");
      const refTable = q.field === "Statut" ? statuses.findTable(m) : "";
      if (refTable && selected && !rows(await grist.docApi.fetchTable(refTable)).some(row => Number(row.id) === selected))
        throw Error("Ce statut n’est plus disponible dans Grist.");
      const value = q.field === "Avancement" ? selected / (progressBaseOne(q.k) ? 100 : 1) : selected;
      if (JSON.stringify(value) !== JSON.stringify(q.before))
        await grist.docApi.applyUserActions([["UpdateRecord", mappedTableId(q.k), q.id, { [m.colId]: value }]]);
      $("quickUpdateDialog").close();
      moving = false;
      await load();
      message("Modification enregistrée.");
    } catch (error) {
      $("quickUpdateError").textContent = "Modification impossible : " + error.message;
    } finally {
      moving = false;
      syncEdition();
      $("quickUpdateChoices").querySelectorAll("button").forEach(b => b.disabled = false);
    }
  };
  function syncEdition() {
    updateHistoryControls();
    $("editionButton").setAttribute("aria-pressed", String(editionEnabled));
    $("editionButton").textContent = phoneMode
      ? editionEnabled
        ? "Édition ✓"
        : "Édition ×"
      : editionEnabled
        ? "Édition activée"
        : "Édition désactivée";
    $("editionButton").title = editionEnabled
      ? "Édition activée"
      : "Édition désactivée";
    document
      .querySelectorAll("[data-view], [data-phone-personal], #personalViewButton, #mappingButton, #refresh, #editionButton")
      .forEach((b) => (b.disabled = moving));
    document
      .querySelectorAll(
        "[data-new], [data-edit], [data-convert], [data-removal]",
      )
      .forEach(
        (b) =>
          (b.disabled =
            !editionEnabled ||
            moving ||
            (b.closest("#detail") &&
              !b.matches("[data-removal]") &&
              inactive(
                selection?.k,
                (data[selection?.k] || []).find((r) => r.id === selection?.id),
              ))),
      );
  }
  let personalActive = false, personalTab = "due", personalMember = "", personalDocumentId = "";
  const personalPanel = $("personalView");
  let personalDueGroup = "mine";
  function personalStorageKey() {
    return personalDocumentId && JSON.stringify(["personalMember", personalDocumentId, cfg("team").tableRef || cfg("team").table]);
  }
  function showPersonal(active) {
    personalActive = active;
    document.body.classList.toggle("personal-view", active);
    personalPanel.hidden = !active;
    for (const button of document.querySelectorAll("#personalViewButton, [data-phone-personal]")) {
      if (active) button.setAttribute("aria-current", "page");
      else button.removeAttribute("aria-current");
    }
  }
  let personalIdentity = { id: null, owner: false }, identityRead = 0;
  let ownerSelectedMember = "";
  async function refreshPersonalIdentity() {
    const revision = ++identityRead;
    personalIdentity = { id: null, owner: false };
    const identity = window.workspaceIdentity;
    if (demo || !identity.matchesSchema(meta, cfg("team").table)) return;
    try {
      const current = identity.profile(rows(await grist.docApi.fetchTable(identity.table)));
      if (revision === identityRead) {
        personalIdentity = current;
        if (!current.owner) ownerSelectedMember = "";
      }
    } catch {
      // The helper may be unavailable to a user with no matching account.
    }
  }
  function personalParents(kind, row) {
    const hierarchy = window.workspacePersonal.hierarchy;
    const parents = new Map(hierarchy.map(tier => [tier, new Map()]));
    function include(tier, record) {
      const bucket = parents.get(tier);
      if (bucket.has(record.id)) return;
      bucket.set(record.id, record);
      const field = hierarchyParentField[tier];
      if (field) targets(tier, record, field).forEach(parent => include(links[tier][field], parent));
    }
    function visit(source, record) {
      const field = hierarchyParentField[source];
      if (field) {
        targets(source, record, field).forEach(parent => include(links[source][field], parent));
      } else if (source === "actions") {
        const associations = actionAssociations(record);
        if (associations.length) associations.forEach(([tier, parent]) => include(tier, parent));
        else {
          targets(source, record, "PointOrigine").forEach(point => visit("points", point));
          targets(source, record, "NoteOrigine").forEach(note => visit("notes", note));
        }
      } else if (source === "notes" || source === "points") {
        const projectField = source === "points" ? "Projets" : "Projet";
        for (const link of [projectField, "Chantiers", "Taches"])
          targets(source, record, link).forEach(parent => include(links[source][link], parent));
        if (source === "points" && hierarchy.every(tier => !parents.get(tier).size))
          targets(source, record, "NoteOrigine").forEach(note => visit("notes", note));
      }
    }
    visit(kind, row);
    return hierarchy.flatMap(tier => {
      const labels = [...parents.get(tier).values()].map(parent => title(tier, parent));
      return labels.length ? [[cfg(tier).label || { projects: "Projet", streams: "Chantier", tasks: "Tâche" }[tier], labels.join(" · ")]] : [];
    });
  }
  function renderPersonal() {
    const toggle = `<label class="dependent-filter"><input type="checkbox" data-show-closed ${$("showClosed").checked ? "checked" : ""}> Afficher terminés et annulés</label>`;
    const openCards = new Set([...personalPanel.querySelectorAll(".personal-card[open]")].map(card =>
      card.dataset.personalKind + ":" + card.dataset.personalId));
    const people = cfg("team").table ? tableRows(cfg("team").table) : [];
    const storageKey = personalStorageKey();
    let saved = "";
    try { if (storageKey) saved = sessionStorage.getItem(storageKey) || ""; } catch {}
    const detected = people.find(row => row.id === personalIdentity.id);
    const findMember = id => people.find(row => String(row.id) === id);
    const member = personalIdentity.owner ? findMember(ownerSelectedMember) || detected :
      detected || findMember(storageKey ? saved : personalMember);
    const choices = people.map(row => [row.id, teamChoice(row)]).sort((a, b) => a[1].localeCompare(b[1], "fr"));
    const identity = detected && !personalIdentity.owner
      ? `<p class="personal-profile" data-personal-identity="${detected.id}" title="${esc(teamChoice(detected))}"><span class="personal-profile-label">Compte Grist identifié · </span><strong>${esc(teamChoice(detected))}</strong></p>`
      : choices.length ? `<label class="personal-profile"><span class="personal-profile-label">Collaborateur</span><select id="personalMember">${detected ? "" : `<option value="">${personalIdentity.owner ? "Choisir un collaborateur" : "Choisir mon nom"}</option>`}${choices.map(([id, name]) =>
        `<option value="${id}"${id === member?.id ? " selected" : ""}>${esc(id === detected?.id ? "Moi · " + name : name)}</option>`).join("")}</select></label>` : "";
    const tabs = [["due", "Échéances"], ["projects", "Projets"], ["notes", "Réunions", "Réunions et points"], ["actions", "Actions"]];
    const heading = `<header class="personal-heading"><h1>Me concernant</h1>${identity}</header>`;
    if (!member) {
      personalPanel.innerHTML = `<div class="personal-content">${heading}<p>${choices.length ? "Choisissez votre nom pour afficher votre périmètre." : "Mappez une table Équipe contenant les collaborateurs pour utiliser cette vue."}</p></div>`;
      return;
    }
    const previewing = personalIdentity.owner && member.id !== detected?.id;
    const memberLabel = teamChoice(member);
    const visible = (kind, row) => !inactive(kind, row) && nativeMatch(kind, row);
    const personalGroups = window.workspacePersonal.collect({
      data, visible, targets, actionAssociations,
      owns: (kind, row) => isTeamReference(col(kind, "Responsable")) &&
        values(val(kind, row, "Responsable")).some(id => Number(id) === member.id),
    });
    const groups = Object.fromEntries(Object.entries(personalGroups).map(([kind, entries]) =>
      [kind, entries.filter(({ row }) => statusVisible(kind, row))]));
    const meetingPoints = new Map(), covered = new Set();
    if (personalTab === "notes") {
      const points = new Map(groups.points.map(entry => [entry.row.id, entry]));
      const byOrigin = new Map();
      for (const point of groups.points) {
        for (const note of targets("points", point.row, "NoteOrigine"))
          addIndexedRow(byOrigin, note.id, point);
      }
      for (const { row } of groups.notes) {
        const entries = [
          ...(byOrigin.get(row.id) || []),
          ...targets("notes", row, "PointsReportes").map(point => points.get(point.id)).filter(Boolean),
        ].filter(point => {
          if (covered.has(point.row.id)) return false;
          covered.add(point.row.id);
          return true;
        });
        meetingPoints.set(row.id, entries);
      }
    }
    const describe = ({ kind, row }) => title(kind, row);
    const dateFor = ({ kind, row }) => dateText(val(kind, row, kind === "notes" ? "Date" : "DateFin"));
    const validDate = day => /^\d{4}-\d{2}-\d{2}$/.test(day);
    const today = localToday();
    function card(entry, { due = false, nested = "" } = {}) {
      const { kind, row, direct, reason } = entry;
      const otherOwners = ownerOptions(kind, row).filter(([id]) => id !== "team:" + member.id).map(([, name]) => name);
      const owner = (direct ? [previewing ? memberLabel : "Vous", ...otherOwners] : otherOwners).join(" · ");
      const source = kind === "points" || kind === "actions" ? meetingOrigin(kind, row) : null;
      const context = [
        entry.context ? "Chemin de rattachement" : direct && !previewing ? "Vous êtes responsable" : owner ? "Responsable · " + owner : "",
        reason ? "Rattaché à " + describe(reason) : "",
        source ? "Issu de " + meetingOriginLabel(source) : "",
      ].filter(Boolean);
      const day = dateFor(entry);
      const late = due && day < today;
      const date = validDate(day) ? `<time datetime="${day}"${late ? ' class="personal-late"' : ""}>${late ? "En retard · " : ""}${day.split("-").reverse().join("/")}</time>` : "";
      const content = displayValue(kind, row, kind === "actions" ? "Commentaire" : "Contenu");
      const links = kind === "notes" ? (meetingPoints.get(row.id) || []).map(point => card(point)).join("") : "";
      const progress = progressPercent(kind, row);
      const statusField = kind === "notes" && !col(kind, "Statut") ? "Etat" : "Statut";
      const facts = [
        ["Responsable", owner || (col(kind, "Responsable") ? "Non renseigné" : "")],
        ...personalParents(kind, row),
        ["Statut", displayValue(kind, row, statusField)],
        ["Avancement", progress == null ? "" : progressText(progress) + " %"],
      ].filter(([, value]) => value);
      const properties = facts.length ? `<dl class="personal-facts">${facts.map(([label, value]) => `<div><dt>${esc(label)}</dt><dd>${esc(value)}</dd></div>`).join("")}</dl>` : "";
      const quick = editionEnabled && !demo ? [statusField, "Avancement"]
        .filter(field => quickFieldEditable(field, col(kind, field)))
        .map(field => `<button type="button" data-quick-field="${field}" data-quick-kind="${kind}" data-quick-id="${row.id}">${field === "Avancement" ? "Avancement" : "Statut"}</button>`).join("") : "";
      const remove = editionEnabled && !demo && !entry.context
        ? `<button type="button" class="personal-delete" data-removal="delete" data-removal-kind="${kind}" data-removal-id="${row.id}">Supprimer</button>` : "";
      const open = openCards.has(kind + ":" + row.id) ? " open" : "";
      return `<details${open} class="personal-card" data-personal-kind="${kind}" data-personal-id="${row.id}"><summary>${date}<small>${esc(kindLabels[kind] || schemas[kind].label)}</small><strong>${esc(describe(entry))}</strong>${context.length ? `<p class="personal-context">${esc(context.join(" · "))}</p>` : ""}</summary>${properties}${content ? `<p>${esc(content)}</p>` : ""}<div class="personal-card-actions">${quick}<button type="button" data-personal-open="${kind}" data-id="${row.id}">Ouvrir la fiche</button>${remove}</div>${links}${nested}</details>`;
    }
    // Context rows can reveal an existing parent path without bringing in its other children.
    function hierarchyCards() {
      const hierarchy = window.workspacePersonal.hierarchy;
      const tiers = hierarchy.map(kind => new Map(groups[kind].map(entry => [entry.row.id, entry])));
      const children = new Map(), attached = new Set();
      for (let tier = hierarchy.length - 1; tier > 0; tier--) {
        const parentKind = hierarchy[tier - 1];
        for (const entry of tiers[tier].values()) {
          for (const parent of targets(entry.kind, entry.row, hierarchyParentField[entry.kind])) {
            if (!visible(parentKind, parent)) continue;
            if (!tiers[tier - 1].has(parent.id)) tiers[tier - 1].set(parent.id, { kind: parentKind, row: parent, context: true });
            const key = parentKind + ":" + parent.id;
            if (!children.has(key)) children.set(key, []);
            children.get(key).push(entry);
            attached.add(entry);
          }
        }
      }
      const branch = entry => card(entry, { nested: (children.get(entry.kind + ":" + entry.row.id) || []).map(branch).join("") });
      return tiers.flatMap(tier => [...tier.values()].filter(entry => !attached.has(entry)).map(branch)).join("");
    }
    const empty = '<p class="empty">Aucun élément dans ce périmètre.</p>';
    let body;
    if (personalTab === "due") {
      const dated = [...window.workspacePersonal.hierarchy.flatMap(kind => groups[kind]), ...groups.actions]
        .filter(entry => validDate(dateFor(entry)) && !closed(entry.kind, entry.row))
        .sort((a, b) => dateFor(a).localeCompare(dateFor(b)));
      const dueGroups = [
        { id: "mine", short: previewing ? "Attribués" : "À moi", label: previewing ? "À traiter par " + memberLabel : "À traiter par moi", entries: dated.filter(entry => entry.direct) },
        { id: "scope", short: previewing ? "Son périmètre" : "Mon périmètre", label: previewing ? "À suivre dans son périmètre" : "À suivre dans mon périmètre", entries: dated.filter(entry => !entry.direct) },
      ];
      body = `<div class="personal-due-tabs" role="group" aria-label="Périmètre des échéances">${dueGroups.map(({ id, short, entries }) =>
        `<button type="button" data-personal-due-tab="${id}" aria-pressed="${personalDueGroup === id}" aria-controls="personal-due-${id}">${short} · ${entries.length}</button>`).join("")}</div>
        <div class="personal-columns" data-active-due-group="${personalDueGroup}">${dueGroups.map(({ id, label, entries }) =>
          `<section class="personal-group" id="personal-due-${id}" data-due-group="${id}"><h2>${esc(label)} · ${entries.length}</h2>${entries.map(entry => card(entry, { due: true })).join("") || empty}</section>`).join("")}</div>`;
    } else if (personalTab === "projects") {
      body = hierarchyCards();
    } else if (personalTab === "notes") {
      body = [...groups.notes, ...groups.points.filter(point => !covered.has(point.row.id))]
        .map(entry => card(entry)).join("");
    } else body = groups.actions.map(entry => card(entry)).join("");
    personalPanel.innerHTML = `<div class="personal-content">${heading}<div class="personal-tabs" role="group" aria-label="Rubriques personnelles">${tabs.map(([id, label, fullLabel]) =>
      `<button type="button" data-personal-tab="${id}" aria-pressed="${personalTab === id}"${fullLabel ? ` aria-label="${fullLabel}" title="${fullLabel}"` : ""}>${label}${fullLabel ? '<span class="personal-tab-extra"> et points</span>' : ""}</button>`).join("")}</div>${personalTab === "due" ? "" : toggle}${body || empty}</div>`;
  }
  personalPanel.addEventListener("change", event => {
    if (event.target.matches("[data-show-closed]")) { updateShowClosed(event.target.checked); return; }
    if (event.target.id !== "personalMember") return;
    if (personalIdentity.owner) {
      ownerSelectedMember = event.target.value;
      renderPersonal();
      $("personalMember")?.focus();
      return;
    }
    personalMember = event.target.value;
    try {
      const key = personalStorageKey();
      if (key) sessionStorage.setItem(key, personalMember);
    } catch {}
    renderPersonal();
    $("personalMember")?.focus();
  });
  personalPanel.addEventListener("click", event => {
    const group = event.target.closest("[data-personal-due-tab]");
    if (group) {
      personalDueGroup = group.dataset.personalDueTab;
      personalPanel.querySelector(".personal-columns").dataset.activeDueGroup = personalDueGroup;
      for (const button of personalPanel.querySelectorAll("[data-personal-due-tab]"))
        button.setAttribute("aria-pressed", String(button === group));
      return;
    }
    const quick = event.target.closest("[data-quick-field]");
    if (quick) {
      openQuickUpdate(quick.dataset.quickKind, Number(quick.dataset.quickId), quick.dataset.quickField);
      return;
    }
    const remove = event.target.closest("[data-removal]");
    if (remove) {
      openRemoval(remove.dataset.removalKind, Number(remove.dataset.removalId), "delete");
      return;
    }
    const tab = event.target.closest("[data-personal-tab]");
    if (tab) {
      personalTab = tab.dataset.personalTab;
      renderPersonal();
      personalPanel.querySelector(`[data-personal-tab="${personalTab}"]`)?.focus();
      return;
    }
    const open = event.target.closest("[data-personal-open]");
    if (!open) return;
    selectRecord(open.dataset.personalOpen, Number(open.dataset.id), open);
  });
  async function openPersonalView() {
    if (moving) return;
    if (editing) {
      message("Enregistrez ou annulez les modifications avant de changer de vue.");
      return;
    }
    $("phoneNav").open = false;
    if (!personalActive && previousLocations.at(-1)?.personal) {
      travel("back");
      return;
    }
    showPersonal(true);
    const refresh = refreshPersonalIdentity();
    render();
    await refresh;
    if (personalActive && (personalIdentity.id !== null || personalIdentity.owner)) render();
  }
  $("personalViewButton").addEventListener("click", openPersonalView);
  document.querySelector("[data-phone-personal]").addEventListener("click", openPersonalView);

  function render({ searchOnly = false } = {}) {
    if (personalActive) {
      document.body.dataset.currentView = "personal";
      $("phoneViewLabel").textContent = "Me concernant";
      document.querySelectorAll("[data-view].active").forEach(button => button.classList.remove("active"));
      renderPersonal();
      syncEdition();
      return;
    }
    const query = norm($("search").value);
    if (query !== treeSearch) {
      searchFolded.clear();
      ownerFolded.clear();
      treeSearch = query;
    }
    const owners = projectOwnerFilterActive() ? JSON.stringify([...quickChoice("ownerFilter")].sort()) : "";
    if (owners !== projectOwners) {
      ownerFolded.clear();
      projectOwners = owners;
    }
    sortDescriptors.clear();
    scopeAllowed = new WeakMap();
    advancedSets = null;
    if (!searchOnly) {
      sortUI();
      document.body.dataset.currentView = view;
      $("phoneViewLabel").textContent =
        view === "streams"
          ? cfg("streams").label || "Chantiers"
          : view === "actions"
            ? "À faire"
            : cfg(view).label || schemas[view].label;
      advancedUI();
      document
        .querySelectorAll("[data-view]")
        .forEach((b) => b.classList.toggle("active", b.dataset.view === view));
      $("unlinked").closest("label").hidden = view !== "actions";
      $("overdue").closest("label").hidden = view !== "actions";
      $("hierarchySortSettings").hidden = view === "actions";
    }
    $("resetFilters").disabled = !(
      Object.values(quickSelections).some(values => values.length) ||
      $("search").value || activeFilterFlags().some(id => $(id).checked) ||
      advancedRules.length || advancedSelected.length || $("advancedValue").value
    );
    const context = "left-" + view;
    let html = "";
    if (view === "notes")
      html = chronologicalCards(view, (data.notes || []).filter(r => outlineVisible("notes", r)))
        .map((r) => branch(tree("notes", r, true), context))
        .join("");
    else if (view === "actions")
      html = chronologicalCards(view, (data.actions || []).filter(r => !transformed("actions", r) && matches("actions", r)))
        .map((r) => branch({ k: "actions", r, kids: [] }, context))
        .join("");
    else if (view === "streams")
      html = outlineRows(view)
        .map((r) => branch(tree(view, r, true), context))
        .join("");
    else {
      const roots = outlineRows("projects").map(r => tree("projects", r, true)).filter(Boolean);
      const orphanTrees = [
        ...outlineRows("streams")
          .filter((r) => !targets("streams", r, "Projet").length)
          .map((r) => ["streams", r]),
        ...outlineRows("tasks")
          .filter((r) => !targets("tasks", r, "Chantier").length)
          .map((r) => ["tasks", r]),
      ]
        .map(([k, r]) => tree(k, r, true)).filter(Boolean);
      if (owners) html = ownerBranches([...roots, ...orphanTrees]);
      else {
        html = roots.map(node => branch(node, context)).join("");
        const orphans = orphanTrees.map(node => branch(node, context)).join("");
        if (orphans) html += "<h3>Éléments sans parent reconnu</h3>" + orphans;
        const standalone = ordered("actions")
          .filter((r) => !actionPlacements(r).length)
          .map((r) => branch(tree("actions", r, true), context))
          .join("");
        html += `<section class="unassigned" data-drop-kind="unassigned" data-drop-id="0"><h3>Actions sans rattachement au projet</h3>${standalone || '<p class="muted">Aucune action autonome.</p>'}</section>`;
      }
    }
    $("list").innerHTML =
      `<div class="actions list-toolbar"><button data-new="${view === "projects" ? "projects" : view}">+ ${view === "projects" ? cfg("projects").label || "Projet" : view === "notes" ? cfg("notes").label || "Note / réunion" : view === "streams" ? cfg("streams").label || "Chantier" : cfg("actions").label || "Action"}</button>${view === "notes" ? '<button type="button" data-meeting-followup>Suivi</button><button type="button" data-manage-instances>Gérer les instances</button>' : view === "actions" ? '<button type="button" data-action-followup>Suivi</button>' : ""}${view === "actions" ? "" : '<button data-fold-all="close">Tout plier</button><button data-fold-all="open">Tout déplier</button>'}</div>` +
      (html ||
        '<p class="empty">Aucun élément. Vérifiez le mapping ou ajustez les filtres.</p>');
    if(view==='notes' && (data.notes||[]).length) {
      const shown=$("list").querySelectorAll('[data-tree-kind="notes"]').length;
      const total=data.notes.length;
      if(shown<total) {
        const info=document.createElement('p');info.className='muted';info.dataset.filteredNotes='';
        const visible=new Set([...$("list").querySelectorAll('[data-tree-kind="notes"]')].map(e=>Number(e.dataset.treeId)));
        const reasons={native:0,state:0,local:0};
        for(const record of data.notes)if(!visible.has(record.id)) {
          if(!nativeMatch('notes',record))reasons.native++;
          else if(transformed('notes',record)||archived('notes',record)&&!$("showArchived").checked)reasons.state++;
          else reasons.local++;
        }
        info.textContent=`${total} réunion(s) chargée(s) depuis « ${cfg('notes').table} », ${shown} affichée(s). ` + [
          reasons.native?`${reasons.native} hors du périmètre Grist de « ${nativeTable} ».`:'',
          reasons.state?`${reasons.state} archivée(s) ou transformée(s).`:'',
          reasons.local?`${reasons.local} masquée(s) par les filtres ou la recherche du widget.`:'',
        ].filter(Boolean).join(' ');
        $("list").append(info);
      }
    }
    if (!searchOnly) renderDetail();
    syncEdition();
    scheduleWorkspaceLocationSave();
  }
  function canDrop(sourceKind, targetKind) {
    return (
      (targetKind === "detached" && ["streams", "tasks", "actions"].includes(sourceKind)) ||
      (sourceKind === "streams" && targetKind === "projects") ||
      (sourceKind === "tasks" && targetKind === "streams") ||
      (sourceKind === "actions" &&
        ["projects", "streams", "tasks", "notes", "unassigned"].includes(
          targetKind,
        ))
    );
  }
  function encodeLink(k, field, targetKind, targetRow) {
    const meta = col(k, field),
      type = meta?.type || "";
    if (
      /^Ref(List)?:/.test(type) &&
      type.split(":")[1] !== cfg(targetKind).table
    )
      throw Error(
        "La référence " + field + " ne pointe pas vers la table attendue.",
      );
    let value = null;
    if (targetRow) {
      value = linkValue(targetKind, targetRow, k, field);
      if (
        !/^Ref/.test(type) &&
        (data[targetKind] || []).filter(
          (r) => String(val(targetKind, r, "Code")) === String(value),
        ).length !== 1
      )
        throw Error(
          "Le code cible n’est pas unique. Corrigez les codes dans Grist.",
        );
    }
    return /^RefList:/.test(type)
      ? ["L", ...(targetRow ? [value] : [])]
      : /^Ref:/.test(type)
        ? value || 0
        : (value ?? "");
  }
  async function performMove(source, destination) {
    if (!editionEnabled || editing || moving || demo) {
      message(
        "Activez le mode Édition et terminez le formulaire en cours pour déplacer un élément.",
        true,
      );
      return false;
    }
    if (source.k === "actions" && multiActionLinks()) {
      message("Modifiez les rattachements de cette action dans son formulaire.", true);
      return false;
    }
    if (!canDrop(source.k, destination.k)) {
      message("Ce niveau ne peut pas être déplacé sous cet élément.", true);
      return false;
    }
    moving = true;
    ++request;
    syncEdition();
    const previous = data;
    try {
      // Work from fresh rows so subtree updates do not reuse an old parent.
      const fresh = await Promise.all(
        Object.keys(schemas).map(async (k) => [
          k,
          cfg(k).table ? rows(await grist.docApi.fetchTable(mappedTableId(k))) : [],
        ]),
      );
      data = Object.fromEntries(fresh);
      const row = (data[source.k] || []).find((r) => r.id === source.id);
      const target = (data[destination.k] || []).find(
        (r) => r.id === destination.id,
      );
      if (
        !row ||
        inactive(source.k, row) ||
        (!["unassigned", "detached"].includes(destination.k) &&
          (!target || inactive(destination.k, target)))
      )
        throw Error(
          "L’élément ou sa destination n’existe plus. Actualisez la liste.",
        );
      if (hasMultipleParents(source.k, row))
        throw Error("Utilisez le bouton Modifier les rattachements pour cet élément partagé.");
      const updates = new Map();
      const set = (k, r, f, targetKind, targetRow, required = false) => {
        const column = cfg(k).fields?.[f];
        if (!column) {
          if (required)
            throw Error(
              "Mappez le champ " +
                schemas[k].label +
                "." +
                f +
                " avant ce déplacement.",
            );
          return;
        }
        if (col(k, f)?.isFormula) {
          if (required)
            throw Error(
              "Le parent est calculé : ce déplacement doit être effectué dans Grist.",
            );
          return;
        }
        const value = encodeLink(k, f, targetKind, targetRow);
        if (JSON.stringify(r[column]) === JSON.stringify(value)) return;
        const key = `${k}:${r.id}`;
        if (!updates.has(key)) updates.set(key, { k, r, fields: {} });
        updates.get(key).fields[column] = value;
        r[column] = value;
        if (column === cfg(k).fields?.Code) currentTrackingIndex().tables.delete(k);
      };
      const normalizeAction = (r) => {
        const task = targets("actions", r, "Tache")[0];
        if (task)
          set(
            "actions",
            r,
            "Chantier",
            "streams",
            targets("tasks", task, "Chantier")[0],
          );
        const stream = targets("actions", r, "Chantier")[0];
        if (task || stream)
          set(
            "actions",
            r,
            "Projet",
            "projects",
            stream && targets("streams", stream, "Projet")[0],
          );
      };
      if (destination.k === "detached" && source.k === "actions") {
        if (!["Projet", "Chantier", "Tache", "NoteOrigine", "PointOrigine"].some((f) => cfg("actions").fields?.[f]))
          throw Error("Mappez les rattachements des actions avant ce déplacement.");
        for (const [f, targetKind] of Object.entries(links.actions))
          set("actions", row, f, targetKind, null, values(val("actions", row, f)).some((v) => v !== 0 && v !== ""));
      } else if (source.k === "streams") {
        set("streams", row, "Projet", "projects", target, true);
        if (!multiActionLinks()) for (const a of data.actions || [])
          if (linkedTo("streams", row, "actions", a)) normalizeAction(a);
      } else if (source.k === "tasks") {
        set("tasks", row, "Chantier", "streams", target, true);
        if (!multiActionLinks()) for (const a of data.actions || [])
          if (has("actions", a, "Tache", row)) normalizeAction(a);
      } else if (destination.k === "notes") {
        set("actions", row, "NoteOrigine", "notes", target, true);
        const point = targets("actions", row, "PointOrigine")[0];
        if (point && !has("points", point, "NoteOrigine", target))
          set("actions", row, "PointOrigine", "points", null, true);
      } else {
        if (destination.k === "tasks")
          set("actions", row, "Tache", "tasks", target, true);
        else {
          set(
            "actions",
            row,
            "Tache",
            "tasks",
            null,
            targets("actions", row, "Tache").length > 0,
          );
          if (destination.k === "streams")
            set("actions", row, "Chantier", "streams", target, true);
          else {
            set(
              "actions",
              row,
              "Chantier",
              "streams",
              null,
              targets("actions", row, "Chantier").length > 0,
            );
            set(
              "actions",
              row,
              "Projet",
              "projects",
              target,
              destination.k === "projects" ||
                (destination.k === "unassigned" &&
                  targets("actions", row, "Projet").length > 0),
            );
          }
        }
        if (
          destination.k === "unassigned" &&
          !["Projet", "Chantier", "Tache"].some(
            (f) => cfg("actions").fields?.[f],
          )
        )
          throw Error(
            "Mappez les rattachements des actions avant ce déplacement.",
          );
        if (destination.k !== "unassigned") normalizeAction(row);
      }
      if (updates.size) {
        trackingIndex = undefined;
        await grist.docApi.applyUserActions(
          [...updates.values()].map((u) => [
            "UpdateRecord",
            cfg(u.k).table,
            u.r.id,
            u.fields,
          ]),
        );
      }
      let refreshWarning = "";
      if (updates.size) {
        try {
          data = Object.fromEntries(
            await Promise.all(
              Object.keys(schemas).map(async (k) => [
                k,
                cfg(k).table
                  ? rows(await grist.docApi.fetchTable(cfg(k).table))
                  : [],
              ]),
            ),
          );
        } catch {
          refreshWarning =
            " Déplacement enregistré, mais les valeurs calculées n’ont pas pu être rechargées. Utilisez Actualiser.";
        }
      }
      // Reveal the new parent's branch; the selection and other folds stay intact.
      for (const context of [
        "left-projects",
        "left-actions",
        "left-notes",
        "right-dependents",
        "right-notes",
      ])
        folded.delete(`${context}:${destination.k}:${destination.id}`);
      filterOptions();
      message(
        updates.size
          ? refreshWarning || "Déplacement enregistré."
          : "Cet élément est déjà rattaché à cette destination.",
      );
      return true;
    } catch (err) {
      data = previous;
      $("moveError").textContent = "Déplacement impossible : " + err.message;
      message("Déplacement impossible : " + err.message, true);
      return false;
    } finally {
      moving = false;
      dragged = null;
      render();
    }
  }
  function openMove(k, id) {
    if (!editionEnabled || editing || moving || demo) return;
    const source = (data[k] || []).find((r) => r.id === id);
    if (!source) return;
    if (k === "actions" && multiActionLinks() || hasParentList(k)) {
      selectRecord(k, id, null);
      openEditor(k, source, null, { reparent: hasParentList(k) });
      if (hasParentList(k)) $("editForm").querySelector(`[data-search-for="${hierarchyParentField[k]}"]`)?.focus();
      return;
    }
    const dialog = $("moveDialog");
    $("moveError").textContent = "";
    dialog.dataset.kind = k;
    dialog.dataset.id = String(id);
    $("moveTitle").textContent = "Déplacer « " + title(k, source) + " »";
    $("moveTarget").innerHTML =
      Object.keys(schemas)
        .filter((target) => canDrop(k, target))
        .map(
          (target) =>
            `<optgroup label="${esc(schemas[target].label)}">${ordered(target)
              .map(
                (r) =>
                  `<option value="${target}:${r.id}">${esc(title(target, r))}</option>`,
              )
              .join("")}</optgroup>`,
        )
        .join("") +
      (k === "actions"
        ? '<option value="unassigned:0">Sans rattachement au projet (réunion conservée)</option>'
        : "") +
      '<option value="detached:0">Aucun rattachement</option>';
    updateDetachConfirmation();
    dialog.showModal();
  }
  function updateDetachConfirmation() {
    const detached = $("moveTarget").value === "detached:0";
    $("moveDetachWarning").hidden = !detached;
    $("moveDetachConfirm").checked = false;
    $("moveDetachConfirm").required = detached;
    $("moveSubmit").textContent = detached ? "Retirer les rattachements" : "Déplacer";
  }
  $("moveTarget").onchange = updateDetachConfirmation;
  $("moveCancel").onclick = () => $("moveDialog").close();
  $("moveForm").onsubmit = async (e) => {
    e.preventDefault();
    const [k, id] = $("moveTarget").value.split(":");
    if (!k) return;
    if (k === "detached" && !$("moveDetachConfirm").checked) return;
    $("moveSubmit").disabled = true;
    try {
      if (
        await performMove(
          {
            k: $("moveDialog").dataset.kind,
            id: Number($("moveDialog").dataset.id),
          },
          { k, id: Number(id) },
        )
      )
        $("moveDialog").close();
    } finally {
      $("moveSubmit").disabled = false;
    }
  };
  const main = document.querySelector("main");
  main.ondragstart = (e) => {
    const row = e.target.closest("[data-drag-kind]");
    if (
      !row ||
      !editionEnabled ||
      editing ||
      moving ||
      demo ||
      e.target.closest("input,textarea,select")
    ) {
      e.preventDefault();
      return;
    }
    dragged = { k: row.dataset.dragKind, id: Number(row.dataset.dragId) };
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData(
      "text/plain",
      title(
        dragged.k,
        (data[dragged.k] || []).find((r) => r.id === dragged.id),
      ),
    );
    row.classList.add("dragging");
  };
  main.ondragover = (e) => {
    const row = e.target.closest("[data-drop-kind]");
    document
      .querySelectorAll(".drop-target")
      .forEach((x) => x.classList.remove("drop-target"));
    if (
      editionEnabled &&
      !editing &&
      !moving &&
      dragged &&
      row &&
      canDrop(dragged.k, row.dataset.dropKind)
    ) {
      e.preventDefault();
      e.dataTransfer.dropEffect = "move";
      row.classList.add("drop-target");
    }
  };
  main.ondrop = (e) => {
    const row = e.target.closest("[data-drop-kind]");
    e.preventDefault();
    document
      .querySelectorAll(".drop-target,.dragging")
      .forEach((x) => x.classList.remove("drop-target", "dragging"));
    if (!dragged || !row) return;
    const source = dragged;
    dragged = null;
    performMove(source, {
      k: row.dataset.dropKind,
      id: Number(row.dataset.dropId),
    });
  };
  main.ondragend = () => {
    dragged = null;
    document
      .querySelectorAll(".drop-target,.dragging")
      .forEach((x) => x.classList.remove("drop-target", "dragging"));
  };

  function forwardedPointColumn() {
    const column = col("notes", "PointsReportes");
    return cfg("points").table && column?.type === "RefList:" + cfg("points").table ? column : null;
  }
  function forwardedPoints(note) {
    return forwardedPointColumn() ? targets("notes", note, "PointsReportes") : [];
  }
  function meetingContainsPoint(note, point) {
    return has("points", point, "NoteOrigine", note) || forwardedPoints(note).some(row => row.id === point.id);
  }
  function pointStartsInMeeting(point, meeting) {
    const native = /^Ref/.test(col("points", "NoteOrigine")?.type || "");
    const origin = native ? meeting.id : val("notes", meeting, "Code");
    return origin !== "" && values(val("points", point, "NoteOrigine")).some(value => String(value) === String(origin));
  }
  function pointForwardButton(point) {
    return editionEnabled && !demo && !inactive("points", point)
      ? '<button type="button" data-forward-point="' + point.id + '">Renvoyer vers une réunion…</button>'
      : "";
  }
  const forwardDialog = $("pointForwardDialog");
  const forwardTarget = $("pointForwardTarget");
  let forwardingPoint = null;
  searchableSelect(forwardTarget, {label: "Réunion destinataire", listId: "pointForwardOptions", floating: true});
  function openPointForward(id) {
    if (!editionEnabled || demo || editing || moving || busy) return;
    const point = (data.points || []).find(row => row.id === id);
    if (!point || inactive("points", point)) return;
    const column = forwardedPointColumn();
    if (!column || column.isFormula) {
      message("Dans Grist, ajoutez une liste de références vers Points à la table des réunions, puis mappez-la dans « Points reportés ».", true);
      return;
    }
    forwardingPoint = point;
    $("pointForwardTitle").textContent = "Renvoyer « " + title("points", point) + " »";
    $("pointForwardError").textContent = "";
    const candidates = (data.notes || []).filter(note => !inactive("notes", note) && !meetingContainsPoint(note, point));
    candidates.sort((a, b) => dateText(val("notes", b, "Date")).localeCompare(dateText(val("notes", a, "Date"))));
    forwardTarget.innerHTML = '<option value="">— Choisir une réunion —</option>' + candidates.map(note => {
      const label = [dateText(val("notes", note, "Date")), displayValue("notes", note, "Instance"), title("notes", note)].filter(Boolean).join(" · ");
      return '<option value="' + note.id + '">' + esc(label) + '</option>';
    }).join("");
    $("pointForwardSave").disabled = !candidates.length;
    forwardDialog.showModal();
  }
  $("pointForwardCancel").onclick = () => forwardDialog.close();
  $("pointForwardNew").onclick = () => {
    const point = forwardingPoint;
    forwardDialog.close();
    openEditor("notes", null, point);
  };
  forwardDialog.addEventListener("close", () => forwardTarget.closest(".reference-picker").dispatchEvent(new Event("pickerclose")));
  forwardDialog.addEventListener("cancel", event => { if (moving) event.preventDefault(); });
  $("pointForwardSave").onclick = async () => {
    const id = Number(forwardTarget.value);
    if (!id || !forwardingPoint || moving) {
      $("pointForwardError").textContent = "Choisissez une réunion destinataire.";
      return;
    }
    moving = true;
    const controls = [...forwardDialog.querySelectorAll("button,input,select")];
    for (const control of controls) control.disabled = true;
    try {
      await refreshMetadata();
      const column = forwardedPointColumn();
      if (!column || column.isFormula) throw Error("Le mapping « Points reportés » a changé.");
      const [meetings, points] = await Promise.all([
        grist.docApi.fetchTable(mappedTableId("notes")), grist.docApi.fetchTable(mappedTableId("points")),
      ]);
      const meeting = rows(meetings).find(row => row.id === id);
      const point = rows(points).find(row => row.id === forwardingPoint.id);
      if (!point || inactive("points", point) || !meeting || inactive("notes", meeting))
        throw Error("Le point ou la réunion n’est plus disponible.");
      const existing = values(meeting[column.colId]).map(Number).filter(Boolean);
      if (!pointStartsInMeeting(point, meeting) && !existing.includes(point.id)) {
        await grist.docApi.applyUserActions([["UpdateRecord", mappedTableId("notes"), id, {
          [column.colId]: ["L", ...existing, point.id],
        }]]);
      }
      forwardDialog.close();
      moving = false;
      await load();
      message("Point disponible dans « " + title("notes", meeting) + " ».");
    } catch (error) {
      $("pointForwardError").textContent = error.message;
    } finally {
      moving = false;
      for (const control of controls) control.disabled = false;
    }
  };

  function linkedTo(k, r, kind, row) {
    if (k === "projects" && kind === "notes")
      return noteProjects(row).some((p) => p.id === r.id);
    if (kind === "points") {
      if (k === "notes") return meetingContainsPoint(r, row);
      if (k === "projects")
        return pointProjects(row).some((p) => p.id === r.id);
      if (k === "streams")
        return (
          has("points", row, "Chantiers", r) ||
          targets("points", row, "Taches").some((t) =>
            has("tasks", t, "Chantier", r),
          )
        );
      if (k === "tasks") return has("points", row, "Taches", r);
      return false;
    }
    if (kind === "actions" && multiActionLinks() && Object.hasOwn(actionDirectFields, k))
      return actionAssociatedWith(k, r, row);
    if (k === "points")
      return kind === "actions" && has("actions", row, "PointOrigine", r);
    if (k === "projects") return linkedProjects(kind, row).some(project => project.id === r.id);
    if (k === "streams")
      return (
        has(kind, row, kind === "notes" ? "Chantiers" : "Chantier", r) ||
        (kind === "actions" &&
          targets(kind, row, "Tache").some((t) =>
            has("tasks", t, "Chantier", r),
          )) ||
        (kind === "notes" &&
          targets(kind, row, "Taches").some((t) =>
            has("tasks", t, "Chantier", r),
          ))
      );
    if (k === "tasks")
      return has(kind, row, kind === "notes" ? "Taches" : "Tache", r);
    return (
      k === "notes" && kind === "actions" && has(kind, row, "NoteOrigine", r)
    );
  }
  const panes = ["list", "detail"];
  let workspaceLocationKey = null, pendingWorkspaceLocation = null, workspaceLocationFrame = 0;
  function paneScroll() {
    const detailOnPhone = document.body.classList.contains("phone-detail");
    return Object.fromEntries(panes.map(id => [id, {
      top: id === "list" && detailOnPhone ? phoneListScroll : $(id).scrollTop,
      left: $(id).scrollLeft,
    }]));
  }
  function restorePaneScroll(scroll) {
    for (const id of panes) {
      $(id).scrollTop = scroll?.[id]?.top ?? 0;
      $(id).scrollLeft = scroll?.[id]?.left ?? 0;
    }
  }
  function trackingTable(kind) {
    const config = cfg(kind);
    return config.tableRef || config.table;
  }
  function readWorkspaceLocation() {
    if (!noteDraftScope) return;
    workspaceLocationKey = "grist-project-like:location:v1:" +
      JSON.stringify([noteDraftScope, location.pathname, location.search]);
    try {
      const saved = JSON.parse(sessionStorage.getItem(workspaceLocationKey));
      if (!["projects", "streams", "notes", "actions"].includes(saved?.view)) return;
      pendingWorkspaceLocation = saved;
      setTrackingView(saved.view === "streams" && !phoneMode ? "projects" : saved.view);
      for (const [key, set] of [["folded", folded], ["known", knownBranches], ["searchFolded", searchFolded], ["ownerFolded", ownerFolded]]) {
        if (Array.isArray(saved[key])) for (const value of saved[key]) set.add(value);
      }
      treeSearch = typeof saved.treeSearch === "string" ? saved.treeSearch : "";
      projectOwners = typeof saved.projectOwners === "string" ? saved.projectOwners : "";
      $("advancedFilters").open = saved.advancedOpen === true;
      $("hierarchySortSettings").open = saved.sortOpen === true;
      if (phoneMode) setPhoneFiltersOpen(saved.phoneFiltersOpen === true);
    } catch {
      // A browser can block access to storage in an embedded widget.
    }
  }
  function saveWorkspaceLocation() {
    if (!workspaceLocationKey || pendingWorkspaceLocation || !Object.keys(data).length) return;
    rememberDetailFolds();
    try {
      sessionStorage.setItem(workspaceLocationKey, JSON.stringify({
        view,
        selection: selection && { ...selection, table: trackingTable(selection.k) },
        folded: [...folded],
        known: [...knownBranches],
        searchFolded: [...searchFolded],
        ownerFolded: [...ownerFolded],
        projectOwners,
        treeSearch,
        scroll: paneScroll(),
        phoneDetail: document.body.classList.contains("phone-detail"),
        phoneFiltersOpen: document.body.classList.contains("phone-filters-open"),
        advancedOpen: $("advancedFilters").open,
        sortOpen: $("hierarchySortSettings").open,
      }));
    } catch {
      // Resume is optional if browser storage is unavailable.
    }
  }
  function scheduleWorkspaceLocationSave() {
    if (!workspaceLocationKey || workspaceLocationFrame) return;
    workspaceLocationFrame = requestAnimationFrame(() => {
      workspaceLocationFrame = 0;
      saveWorkspaceLocation();
    });
  }
  for (const id of panes) $(id).addEventListener("scroll", scheduleWorkspaceLocationSave, { passive: true });
  for (const id of ["advancedFilters", "hierarchySortSettings"])
    $(id).addEventListener("toggle", scheduleWorkspaceLocationSave);
  window.addEventListener("pagehide", saveWorkspaceLocation);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") saveWorkspaceLocation();
  });

  const previousLocations = [],
    nextLocations = [];
  const filterIds = [
    "projectFilter",
    "ownerFilter",
    "statusFilter",
    "search",
    "unlinked",
    "showArchived",
    "showClosed",
    "overdue",
  ];
  function rememberDetailFolds() {
    $("detail")
      .querySelectorAll("details[data-section-key]")
      .forEach((d) =>
        d.open
          ? folded.delete(d.dataset.sectionKey)
          : folded.add(d.dataset.sectionKey),
      );
  }
  function personalCardPath(card) {
    const path = [];
    while (card) {
      path.unshift(card.dataset.personalKind + ":" + card.dataset.personalId);
      card = card.parentElement.closest(".personal-card");
    }
    return path.join("/");
  }
  function capturePersonalLocation(source) {
    return {
      tab: personalTab,
      dueGroup: personalDueGroup,
      owner: ownerSelectedMember,
      openCards: [...personalPanel.querySelectorAll(".personal-card[open]")].map(personalCardPath),
      scroll: personalPanel.scrollTop,
      focus: personalCardPath(source?.closest(".personal-card")),
    };
  }
  function restorePersonalLocation(location) {
    const openCards = new Set(location.openCards);
    let focus;
    for (const card of personalPanel.querySelectorAll(".personal-card")) {
      const path = personalCardPath(card);
      card.open = openCards.has(path);
      if (path === location.focus) focus = card.querySelector(":scope > .personal-card-actions [data-personal-open]");
    }
    personalPanel.scrollTop = location.scroll;
    focus?.focus({ preventScroll: true });
  }
  function captureLocation(source = null) {
    rememberDetailFolds();
    let focus = null;
    if (source) {
      const pane = source.closest("#list, #detail");
      if (pane)
        focus = {
          pane: pane.id,
          index: [...pane.querySelectorAll("[data-kind]")].indexOf(source),
        };
    }
    return {
      selection: selection ? { ...selection } : null,
      view,
      personal: personalActive ? capturePersonalLocation(source) : null,
      phoneDetail: document.body.classList.contains("phone-detail"),
      quickSelections: structuredClone(quickSelections),
      advancedJoin,
      advancedSelected: [...advancedSelected],
      advancedRules: structuredClone(advancedRules),
      filters: Object.fromEntries(
        filterIds.map((id) => [
          id,
          $(id).type === "checkbox" ? $(id).checked : $(id).value,
        ]),
      ),
      folded: [...folded],
      searchFolded: [...searchFolded],
      ownerFolded: [...ownerFolded],
      projectOwners,
      known: [...knownBranches],
      scroll: paneScroll(),
      focus,
    };
  }
  function rememberLocation(source) {
    previousLocations.push(captureLocation(source));
    if (previousLocations.length > 100) previousLocations.shift();
    nextLocations.length = 0;
  }
  function updateHistoryControls() {
    document
      .querySelectorAll('[data-history="back"]')
      .forEach(
        (b) => (b.disabled = !previousLocations.length || !!editing || moving),
      );
    document
      .querySelectorAll('[data-history="forward"]')
      .forEach(
        (b) => (b.disabled = !nextLocations.length || !!editing || moving),
      );
  }
  function historyToolbar(itemActions = "", projectTimeline = false) {
    const back = previousLocations.at(-1)?.personal ? "Retour à Me concernant" : "Retour";
    return `<div class="detail-navigation">
      <nav aria-label="Navigation du panneau"><button type="button" data-history="back">← ${back}</button><button type="button" data-history="forward">Suivant →</button>${projectTimeline ? '<button type="button" data-project-timeline>Timeline du projet</button>' : ""}</nav>
      ${itemActions ? `<div class="detail-item-actions">${itemActions}</div>` : ""}
    </div>`;
  }
  function restoreLocation(location) {
    const personal = location.personal;
    showPersonal(!!personal);
    phoneDetail(!personal && location.phoneDetail);
    if (personal) {
      personalTab = personal.tab;
      personalDueGroup = personal.dueGroup;
      ownerSelectedMember = personal.owner;
    }
    setTrackingView(location.view);
    Object.assign(
      quickSelections,
      structuredClone(
        location.quickSelections || {
          projectFilter: [],
          ownerFilter: [],
          statusFilter: [],
        },
      ),
    );
    advancedJoin=location.advancedJoin==='or'?'or':'and';
    advancedSelected = [...(location.advancedSelected || [])];
    advancedRules = structuredClone(location.advancedRules || []);
    selection = location.selection;
    folded.clear();
    location.folded.forEach((key) => folded.add(key));
    searchFolded.clear();
    (location.searchFolded || []).forEach((key) => searchFolded.add(key));
    ownerFolded.clear();
    (location.ownerFolded || []).forEach(key => ownerFolded.add(key));
    projectOwners = location.projectOwners || "";
    treeSearch = norm(location.filters.search || "");
    knownBranches.clear();
    location.known.forEach((key) => knownBranches.add(key));
    filterOptions();
    if (location.filters.advancedKind) {
      $("advancedKind").value = location.filters.advancedKind;
      advancedUI();
    }
    for (const [id, value] of Object.entries(location.filters)) {
      if ($(id).type === "checkbox") $(id).checked = value;
      else $(id).value = value;
    }
    render();
    persistFilters(true);
    if (location.focus?.index >= 0)
      $(location.focus.pane)
        .querySelectorAll("[data-kind]")
        [location.focus.index]?.focus({ preventScroll: true });
    restorePaneScroll(location.scroll);
    if (personal) restorePersonalLocation(personal);
  }
  function travel(direction) {
    if (editing || moving) return;
    const from = direction === "back" ? previousLocations : nextLocations;
    const to = direction === "back" ? nextLocations : previousLocations;
    if (!from.length) return;
    to.push(captureLocation());
    restoreLocation(from.pop());
  }
  function selectRecord(k, id, source) {
    const fromPersonal = personalActive && source?.matches("[data-personal-open]");
    if (fromPersonal) {
      rememberLocation(source);
      showPersonal(false);
      setTrackingView(k === "actions" ? "actions" : ["notes", "points"].includes(k) ? "notes" : "projects");
      filterOptions();
    }
    phoneDetail(true);
    if (!fromPersonal) {
      if (selection?.k === k && selection.id === id) return;
      rememberLocation(source);
    }
    const left = { top: $("list").scrollTop, left: $("list").scrollLeft };
    selection = { k, id };
    render();
    $("list").scrollTop = left.top;
    $("list").scrollLeft = left.left;
    $("detail").scrollTop = 0;
    $("detail").scrollLeft = 0;
  }

  function associatedMeetings(k, record, actions) {
    const meetings = new Map();
    const add = (note, reason) => {
      if (!note || (archived("notes", note) && !$("showArchived").checked))
        return;
      if (!meetings.has(note.id))
        meetings.set(note.id, {
          note,
          reasons: new Set(),
          pointIds: new Set(),
          actionIds: new Set(),
        });
      meetings.get(note.id).reasons.add(reason);
      return meetings.get(note.id);
    };
    for (const note of ordered("notes"))
      if (linkedTo(k, record, "notes", note)) {
        const direct =
          k === "projects"
            ? has("notes", note, "Projet", record)
            : k === "streams"
              ? has("notes", note, "Chantiers", record)
              : k === "tasks"
                ? has("notes", note, "Taches", record)
                : false;
        add(note, direct ? "Lien direct" : "Via un élément lié");
      }
    for (const point of k === "points"
      ? [record]
      : ordered("points").filter((p) => linkedTo(k, record, "points", p))) {
      for (const note of targets("points", point, "NoteOrigine")) {
        const entry = add(note, "Via le point : " + title("points", point));
        if (entry) entry.pointIds.add(point.id);
      }
    }
    for (const action of actions) {
      const notes = targets("actions", action, "NoteOrigine");
      for (const point of targets("actions", action, "PointOrigine"))
        notes.push(...targets("points", point, "NoteOrigine"));
      for (const note of notes) {
        const entry = add(note, "Via l’action : " + title("actions", action));
        if (entry) entry.actionIds.add(action.id);
      }
    }
    return [...meetings.values()].sort((a, b) =>
      dateText(val("notes", b.note, "Date")).localeCompare(
        dateText(val("notes", a.note, "Date")),
      ),
    );
  }
  function meetingAssociationCard(entry, includeActions = true) {
    const node = tree("notes", entry.note);
    // Only show points/actions explaining this association, not unrelated agenda items.
    node.kids = node.kids.filter((child) =>
      child.k === "points"
        ? entry.pointIds.has(child.r.id) ||
          child.kids.some((a) => entry.actionIds.has(a.r.id))
        : includeActions && entry.actionIds.has(child.r.id),
    );
    if (!includeActions) node.kids = node.kids.map(child => ({ ...child, kids: [] }));
    return `<div class="associated-meeting" data-meeting-id="${entry.note.id}">${branch(node, includeActions ? "right-notes" : "right-meeting-points").replace("</strong>", '</strong><small class="meeting-reasons">' + esc([...entry.reasons].join(" · ")) + "</small>")}</div>`;
  }
  function relationLabel(field) {
    return (
      {
        Tache: "Tâche",
        Taches: "Tâches",
        NoteOrigine: "Note / réunion d’origine",
        PointsReportes: "Points reportés",
        PointOrigine: "Point de discussion d’origine",
        Projets: "Projets",
      }[field] || field
    );
  }
  function linkedNoteContent(text, onlyActions = false) {
    return String(text || "").split(/(\[\[(?:point|action):\d+\]\])/g).map(part => {
      const match = part.match(/^\[\[(point|action):(\d+)\]\]$/);
      if (!match) return onlyActions ? "" : esc(part);
      const kind = match[1] === "point" ? "points" : "actions";
      if (onlyActions && kind !== "actions") return "";
      const row = (data[kind] || []).find(row => row.id === Number(match[2]));
      if (!row) return '<span class="muted">Élément lié indisponible</span>';
      const content = kind === "points" ? ["Contenu", "Decision"] : ["Commentaire"];
      return `<span class="linked-note-item"><button type="button" data-kind="${kind}" data-id="${row.id}">${esc(kindLabels[kind] + " · " + title(kind, row))}</button>${content.filter(field => val(kind, row, field)).map(field =>
        `<span class="text">${esc(displayValue(kind, row, field))}</span>`).join("")}</span>`;
    }).join("");
  }

  function pointReading(point) {
    const texts = ["Contenu", "Decision"].filter(field => val("points", point, field)).map(field =>
      `<h4>${field === "Contenu" ? "Notes" : "Décision"}</h4><div class="text">${esc(displayValue("points", point, field))}</div>`);
    return texts.length ? `<div class="meeting-point-reading">${texts.join("")}</div>` : "";
  }
  function detailSection(k, r, name, label, content) {
    const key = `section:${k}:${r.id}:${name}`;
    if (!knownBranches.has(key)) {
      knownBranches.add(key);
      if (["actions", "meetings"].includes(name)) folded.add(key);
    }
    return `<details class="detail-section" data-section-key="${key}" ${folded.has(key) ? "" : "open"}><summary>${esc(label)}</summary>${content}</details>`;
  }
  document.querySelector("main").addEventListener(
    "toggle",
    (e) => {
      const d = e.target;
      if (d.matches?.("details[data-section-key]") && d.isConnected) {
        d.open
          ? folded.delete(d.dataset.sectionKey)
          : folded.add(d.dataset.sectionKey);
        scheduleWorkspaceLocationSave();
      }
    },
    true,
  );
  const hierarchyKinds = ["projects", "streams", "tasks"];
  function isHierarchyParentField(kind, field) {
    return hierarchyParentField[kind] === field;
  }
  function hierarchyParents(kind, row, editingView) {
    const parents = Object.fromEntries(hierarchyKinds.map(level => [level, new Map()]));
    function add(level, records) {
      for (const record of records) parents[level].set(record.id, record);
    }
    for (const [field, level] of Object.entries(links[kind] || {})) {
      if (parents[level] && !["TacheOrigine", "ActionOrigine"].includes(field))
        add(level, targets(kind, row, field));
    }
    for (const task of parents.tasks.values()) add("streams", targets("tasks", task, "Chantier"));
    for (const stream of parents.streams.values()) add("projects", targets("streams", stream, "Projet"));
    return hierarchyKinds.flatMap(level => parents[level].size
      ? `<dt>${esc(kindLabels[level])}</dt><dd data-parent-level="${level}">${[...parents[level].values()].map(parent => {
        const label = esc(title(level, parent));
        return editingView ? label : `<button type="button" class="detail-parent-link" data-kind="${level}" data-id="${parent.id}">${label}</button>`;
      }).join("<br>")}</dd>`
      : []);
  }

  function renderDetail(showMapped = false) {
    if (editing?.inline) return;
    const k = selection?.k,
      r = (data[k] || []).find((r) => r.id === selection.id);
    if (!r) {
      $("detail").innerHTML =
        historyToolbar() +
        '<h2>Votre espace de suivi</h2><p class="text muted">Sélectionnez un projet, une réunion ou une action pour lire son contenu et retrouver ses liens.</p>';
      updateHistoryControls();
      return;
    }
    const editable = !inactive(k, r);
    const itemActions =
      (editable ? '<button type="button" data-edit="1">Modifier</button>' : "") +
      (transformed(k, r) || k !== "projects" && !archived(k, r) ? "" : `<button type="button" data-removal="${archived(k, r) ? "restore" : "archive"}">${archived(k, r) ? "Restaurer" : "Archiver"}…</button>`) +
      '<button type="button" data-removal="delete">Supprimer…</button>';
    const visibleField = (field) => {
      if (!cfg(k).fields?.[field]) return false;
      if (showMapped) return true;
      const reference = /^Ref(List)?:/.test(col(k, field)?.type || "") || links[k]?.[field];
      return values(val(k, r, field)).some(value =>
        String(value ?? "").trim() !== "" && !(reference && value === 0),
      );
    };
    let html = historyToolbar(itemActions, hierarchyKinds.includes(k) && !showMapped) +
      `<small>${esc(schemas[k].label)}</small><h2 data-slot="Titre">${esc(title(k, r))}</h2>`;
    const origin = k === "points" || k === "actions" ? meetingOrigin(k, r) : null;
    if (k === "points" || origin)
      html += `<p class="point-origin">${esc(meetingOriginLabel(origin))}</p>`;
    if (!editable) {
      html +=
        `<p class="muted">${transformed(k, r) ? "Transformé" : "Archivé"} — conservé pour l’historique.</p>` +
        conversionTarget(k, r)
          .map(([kind, row]) => item(kind, row))
          .join("");
    }
    const properties = [
      "Responsable",
      "ResponsableDiPSi",
      "ParticipantsInternes",
      "ParticipantsExternes",
      "Instance",
      "Date",
      ...(k === "notes" ? ["Nom"] : []),
      "DateDebut",
      "DateFin",
      "Statut",
      "Echeance",
      "Etat",
      ...(cfg(k).extraFields || []).map(extra => extra.id),
      "Description",
    ].filter(visibleField);
    const parents = hierarchyParents(k, r, showMapped);
    const percent = progressPercent(k, r);
    const progress = cfg(k).fields?.Avancement && (showMapped || percent !== null)
      ? `<dt>${esc(fieldLabel(k, "Avancement"))}</dt><dd data-slot="Avancement">${percent === null ? "Non renseigné" : `${progressText(percent)} % <progress max="100" value="${Math.max(0, Math.min(100, percent))}" aria-label="${esc(fieldLabel(k, "Avancement"))}"></progress>`}</dd>` : "";
    if (parents.length || properties.length || progress) {
      html += '<dl class="detail-properties">' + parents.join("") + properties.map(field => {
        const isDate = field.startsWith("Date") || col(k, field)?.type === "Date";
        const value = isDate ? dateText(val(k, r, field)) : displayValue(k, r, field);
        return `<dt>${esc(fieldLabel(k, field))}</dt><dd data-slot="${field}">${esc(value)}</dd>`;
      }).join("") + progress + "</dl>";
    }
    if (editable && ["actions", "tasks"].includes(k))
      html += `<button type="button" data-convert="${k}" data-convert-id="${r.id}">Faire évoluer en ${k === "actions" ? "tâche" : "chantier"}…</button>`;
    for (const [f, target] of Object.entries(links[k] || {})) {
      if (!visibleField(f)) continue;
      if (isHierarchyParentField(k, f) && !editing?.reparent ||
        !showMapped && hierarchyKinds.includes(target) && f !== "TacheOrigine") continue;
      const rs = targets(k, r, f);
      const empty = showMapped ? "Aucun rattachement" : "Rattachement indisponible";
      html += `<section class="relation-field"><h3>${esc(fieldLabel(k, f))}</h3><div data-slot="${f}">${rs.length ? rs.map((x) => item(target, x)).join("") : `<span class="muted">${empty}</span>`}</div></section>`;
    }
    for (const f of ["Contenu", "Decision", "Commentaire"]) {
      if (!visibleField(f)) continue;
      const content = `<h3>${esc(cfg(k).fieldLabels?.[f] || (f === "Contenu" ? "Notes et décisions" : f))}</h3><div class="text" data-slot="${f}">${k === "notes" && f === "Contenu" && !showMapped ? linkedNoteContent(val(k, r, f)) : esc(displayValue(k, r, f))}</div>`;
      html += k === "notes" && f === "Contenu" && !showMapped
        ? `<section class="meeting-notes-reading">${content}</section>`
        : content;
    }
    if (["projects", "streams", "tasks"].includes(k))
      html += `<div class="actions">${k !== "tasks" ? `<button data-new="${k === "projects" ? "streams" : "tasks"}">+ ${k === "projects" ? cfg("streams").label || "Chantier" : cfg("tasks").label || "Tâche"}</button>` : ""}<button data-new="notes">+ Note</button><button data-new="actions">+ Action</button></div>`;
    if (k === "notes")
      html += cfg("points").table
        ? '<div class="actions"><button data-new="points">+ Point de discussion</button></div>'
        : '<p class="muted">Pour structurer cette réunion en points, importez la table Points puis configurez son mapping.</p>';
    if (k === "points")
      html +=
        '<div class="actions"><button data-new="actions">+ Action issue de ce point</button>' + pointForwardButton(r) + '</div>' +
        (data.notes || []).filter(note => forwardedPoints(note).some(point => point.id === r.id)).map(note =>
          '<p>Reporté vers <button type="button" data-kind="notes" data-id="' + note.id + '">' + esc(title('notes', note)) + '</button></p>').join('');
    if (k === "notes") {
      const related = ordered("points").filter(point => linkedTo(k, r, "points", point));
      if (related.length) {
        const pointCard = point => {
          const origin = targets("points", point, "NoteOrigine")[0];
          const owned = has("points", point, "NoteOrigine", r);
          const provenance = owned ? "" : `<p>Point reporté depuis ${esc(origin ? title("notes", origin) : "une réunion non retrouvée")}</p>`;
          const associations = ["Projets", "Chantiers", "Taches"].filter(field => targets("points", point, field).length).map(field =>
            `<p>${esc(fieldLabel("points", field))} : ${esc(displayValue("points", point, field))}</p>`);
          const node = tree("points", point);
          return `<div ${owned ? "data-owned-point" : ""}>${branch(node, "right-points")}${provenance}${pointForwardButton(point)}${associations.join("")}</div>`;
        };
        const owned = related.filter(point => has("points", point, "NoteOrigine", r));
        const reported = related.filter(point => !owned.includes(point));
        html += `<section data-meeting-points>
          ${owned.length ? '<h3 data-owned-point>Points de discussion</h3>' + owned.map(pointCard).join("") : ""}
          ${reported.length ? '<h3>Points à traiter</h3>' + reported.map(pointCard).join("") : ""}
        </section>`;
      }
    }
    if (k === "notes")
      html +=
        '<div class="actions"><button data-new="actions">+ Action issue de cette note</button></div>';
    const deps = children(k, r).filter(
      ([kind]) => !["actions", "points"].includes(kind),
    );
    const filterDependents = hierarchyKinds.includes(k);
    if (deps.length || filterDependents)
      html += detailSection(
        k,
        r,
        "dependents",
        "Éléments dépendants",
        (filterDependents
          ? `<label class="dependent-filter"><input type="checkbox" data-show-closed ${$("showClosed").checked ? "checked" : ""}> Afficher terminés et annulés</label>`
          : "") +
          deps
            .map(([kind, row]) => branch(visibleDependentTree(tree(kind, row)), "right-dependents", { k, r }))
            .join(""),
      );
    if (k !== "actions") {
      const actions = (data.actions || []).filter(
        (x) =>
          linkedTo(k, r, "actions", x) &&
          (!archived("actions", x) || $("showArchived").checked) &&
          (["notes", "points"].includes(k) || !transformed("actions", x)),
      );
      html += detailSection(
        k,
        r,
        "actions",
        "Actions associées",
        actions
          .filter((x) => statusVisible("actions", x))
          .map((x) => {
            return actionPlacements(x).some(([type, parent]) => type === k && parent.id === r.id)
              ? branch(tree("actions", x), "right-actions", { k, r })
              : item("actions", x);
          })
          .join("") ||
          '<p class="muted">Aucune action liée.</p>',
      );
      if (k !== "notes") {
        const meetings = associatedMeetings(k, r, actions);
        const pointsWithMeetings = new Set(meetings.flatMap(entry => [...entry.pointIds]));
        const separatePoints = filterDependents ? ordered("points").filter(point =>
          !pointsWithMeetings.has(point.id) && linkedTo(k, r, "points", point)) : [];
        html += detailSection(k, r, "meetings", filterDependents ? "Réunions et points de discussion" : "Notes et réunions associées",
          meetings.map(entry => meetingAssociationCard(entry, !filterDependents)).join("") +
          separatePoints.map(point => branch({ k: "points", r: point, kids: [] }, "right-points")).join("") ||
          '<p class="muted">Aucune réunion ni point associé.</p>');
      }
    }
    if (k === "actions") {
      const meetings = associatedMeetings(k, r, [r]);
      html += detailSection(
        k,
        r,
        "meetings",
        "Notes et réunions associées",
        meetings.map(entry => meetingAssociationCard(entry)).join("") ||
          '<p class="muted">Aucune note liée.</p>',
      );
    }
    $("detail").innerHTML = html;
    syncEdition();
  }
  function updateShowClosed(value) {
    $("showClosed").checked = value;
    const top = $("detail").scrollTop;
    filterOptions();
    render();
    $("detail").scrollTop = top;
    persistFilters(true);
  }
  $("detail").addEventListener("change", event => {
    if (event.target.matches("[data-show-closed]")) updateShowClosed(event.target.checked);
  });
  function mappedTableId(k) {
    const c=cfg(k),table=tables.find(t=>t.tableId===c.table && (!c.tableRef || Number(t.id)===Number(c.tableRef)));
    if(!table)throw Error(`La table « ${c.table || "non mappée"} » est introuvable pour ${schemas[k].label}. Ouvrez Mapping et sélectionnez sa table réelle. Il n’est pas nécessaire de la renommer.`);
    return table.tableId;
  }
  let latestDataLoad=Promise.resolve(false);
  function load() {
    latestDataLoad=loadData();
    return latestDataLoad;
  }
  async function waitForLatestDataLoad() {
    // Option echoes can supersede the first load while a detached window starts.
    // Its composer must index the last completed load, rather than an aborted one.
    for(;;) {
      const pending=latestDataLoad, complete=await pending;
      if(pending===latestDataLoad)return complete;
    }
  }
  async function loadData() {
    if (moving) return;
    const token = ++request;
    try {
      if(!demo)await refreshMetadata();
      const pairs = await Promise.all(
        Object.keys(schemas).map(async (k) => [
          k,
          cfg(k).table ? rows(await grist.docApi.fetchTable(mappedTableId(k))) : [],
        ]),
      );
      if (token !== request) return;
      data = Object.fromEntries(pairs);
      scopeAllowed=new WeakMap();
      sortDescriptors.clear();
      await loadReferences();
      try { await instanceManager.refresh(); } catch { /* Optional configuration may be unavailable under ACLs. */ }
      if (token !== request) return;
      if (personalActive) await refreshPersonalIdentity();
      if (token !== request) return;
      currentTrackingIndex().searchText.clear();
      const saved = nativePending ? null : pendingWorkspaceLocation;
      const scroll = saved?.scroll || paneScroll();
      if (saved) {
        const record = saved.selection;
        const row = Object.hasOwn(schemas, record?.k) &&
          trackingTable(record.k) === record.table &&
          data[record.k]?.find(item => item.id === record.id);
        if (row && nativeMatch(record.k, row)) selection = { k: record.k, id: record.id };
        pendingWorkspaceLocation = null;
      }
      applyLabels();
      filterOptions();
      render();
      restorePaneScroll(scroll);
      if (phoneMode && saved?.phoneDetail && selection) {
        phoneDetail(true);
        restorePaneScroll(scroll);
      }
      message(
        [referenceWarning,nativeWarning ||
          (demo
            ? "Démonstration : données fictives, édition désactivée."
            : Object.keys(schemas).filter(
                  (k) =>
                    k !== "points" && (!cfg(k).table || !cfg(k).fields?.Titre),
                ).length
              ? (mappingAllowed ? "Mapping incomplet : choisissez les tables et leurs champs." : "Configuration incomplète. Contactez le propriétaire du document.")
              : "")].filter(Boolean).join(" "), Boolean(referenceWarning),
      );
      return true;
    } catch (e) {
      message("Chargement impossible : " + e.message, true);
      return false;
    }
  }
  function reconcileMeetingParticipants(config) {
    const note = config.notes;
    if (!note?.table || !note.fields) return;
    const { fields, columnRefs, fieldLabels } = note;
    // Classify the old field by its Grist type, without moving or rewriting any values.
    const hasLegacy = Object.hasOwn(fields, "Participants");
    const legacy = hasLegacy ? meta.find(column => column.table === note.table && column.colId === fields.Participants) :
      meta.find(column => column.table === note.table && norm(column.colId) === "participants");
    if (hasLegacy && fields.Participants && !legacy) return;
    const internal = legacy && /^Ref(List)?:/.test(legacy.type || "");
    const destination = internal ? "ParticipantsInternes" : "ParticipantsExternes";
    if (legacy && !Object.hasOwn(fields, destination) &&
        !Object.entries(fields).some(([field, id]) => field !== "Participants" && id === legacy.colId)) {
      fields[destination] = legacy.colId;
      if (columnRefs) columnRefs[destination] = legacy.id;
    }
    if (hasLegacy) {
      delete fields.Participants;
      if (columnRefs) delete columnRefs.Participants;
      if (fieldLabels) delete fieldLabels.Participants;
    }
  }
  function detect(d, force = false) {
    const copy = structuredClone(d);
    for (const [k, s] of Object.entries({ ...schemas, team: teamSchema })) {
      copy[k] ||= { table: "", fields: {} };
      const c = copy[k];
      if (!c.table && (!Object.hasOwn(d[k] || {}, "table") || force)) {
        const found = tables.filter((t) =>
          s.aliases.some(
            (a) => norm(a) === norm(t.label) || norm(a) === norm(t.tableId),
          ),
        );
        if (found.length === 1) c.table = found[0].tableId;
      }
      c.fields ||= {};
      for (const f of s.fields) {
        if (c.fields[f] || (!force && Object.hasOwn(c.fields, f))) continue;
        const names = s.fieldAliases?.[f] || aliases[f] || [f];
        const columns = meta.filter(
          (x) => x.table === c.table && !x.colId.startsWith("gristHelper_"),
        );
        const exact = columns.filter((x) => norm(x.colId) === norm(f));
        const labels = columns.filter((x) => norm(x.label) === norm(f));
        const found = exact.length
          ? exact
          : labels.length
            ? labels
            : columns.filter((x) =>
                names.some(
                  (a) => norm(a) === norm(x.colId) || norm(a) === norm(x.label),
                ),
              );
        if (
          found.length === 1 &&
          !(f === "ResponsableDiPSi" && found[0].colId === c.fields.Responsable)
        )
          c.fields[f] = found[0].colId;
      }
    }
    reconcileMeetingParticipants(copy);
    return copy;
  }
  function accountDefaultsPlan() {
    const email = col("team", "Email");
    return window.workspaceDefaults.plan(cfg("team").table,
      ["Text", "Any"].includes(email?.type) ? email.colId : null,
      (kind, field) => field === window.workspaceDefaults.participants
        ? meta.find(column => column.table === cfg(kind).table && column.colId === field) : col(kind, field));
  }
  function needsMeetingMetadata() {
    try { return window.workspaceMeetingMetadata.plan(cfg, col, meta).length > 0; }
    catch { return true; } // Keep the assistant available to explain incompatible mappings.
  }
  function needsAccountDefaults() {
    const { changes, issues } = accountDefaultsPlan();
    return changes.length > 0 || issues.length > 0;
  }
  let mappingAllowed = false;
  async function refreshMappingAccess() {
    mappingAllowed = !demo && !window.NoteWindows?.child && await window.canManageWorkspaceMapping(grist);
    $("mappingButton").hidden = !mappingAllowed;
    if (!mappingAllowed) $("mapping").hidden = true;
    return mappingAllowed;
  }
  function mappingUI() {
    if (!mappingAllowed) return;
    const options = (opts, v) =>
      '<option value="">— Non mappé —</option>' +
      (v && !opts.some(([id])=>id===v) ? `<option selected value="${esc(v)}">${esc(v)} — introuvable</option>` : '') +
      opts
        .map(
          ([id, label]) =>
            `<option value="${esc(id)}" ${v === id ? "selected" : ""}>${esc(label)}</option>`,
        )
        .join("");
    const team = draft.team || { fields: {} };
    const teamMapping = `<fieldset><legend>Équipe</legend><p>Annuaire commun pour les responsables internes. Reliez chaque champ Responsable à une Référence vers cette table. Responsable externe reste en Texte. Le prénom sert à l’affichage et l’e-mail prépare les futures vues « Mes… ».</p>
      <label>Table<select data-map="team" data-field="table">${options(tables.map(table => [table.tableId, table.label || table.tableId]), team.table)}</select></label>
      ${teamSchema.fields.map(field => `<label>${{Prenom:"Prénom",Email:"E-mail"}[field] || field}
        <select data-map="team" data-field="${field}">${options(meta.filter(column => column.table === team.table && !column.colId.startsWith("gristHelper_"))
          .map(column => [column.colId, column.label || column.colId]), team.fields?.[field])}</select></label>`).join("")}</fieldset>`;
    $("mappingContent").innerHTML =
      '<h2>Tables et champs</h2>' +
      (!demo && installation && (!mappingWasSaved || installationPending)
        ? '<div class="actions"><button type="button" id="installTables">Installer les tables du suivi…</button></div>'
        : "") +
      (!demo && mappingWasSaved && window.workspaceIdentity
        ? '<div class="actions"><button type="button" id="configureIdentity">Configurer l’identification dans Me concernant…</button></div>'
        : "") +
      (!demo && mappingWasSaved && window.workspaceMeetingMetadata && needsMeetingMetadata()
        ? '<div class="actions"><button type="button" id="configureMeetingMetadata">Afficher le titre et la date via les points et actions…</button></div>'
        : "") +
      (!demo && mappingWasSaved && window.workspaceAccess
        ? '<div class="actions"><button type="button" id="configureAccess">Préparer ou activer les droits…</button></div>'
        : "") + (!demo && mappingWasSaved && window.workspaceDefaults && needsAccountDefaults()
        ? '<div class="actions"><button type="button" id="configureDefaults">Activer les valeurs par défaut du compte Grist</button></div><p id="defaultsStatus" role="status"></p>'
        : "") + '<p>La réouverture conserve tous vos choix, y compris les champs non mappés. La détection est relancée uniquement avec le bouton dédié. Un champ vide est facultatif, sauf Titre. Mappez les parents pour construire la hiérarchie. Les colonnes de formule sont lisibles et restent protégées en édition.</p><p>DateFin est une date précise pour le calendrier et les retards. Echeance est un texte libre (ex. « avant le Codir »). Vous pouvez ne mapper qu’un seul des deux.</p><div class="actions"><button id="detect">Détecter les champs manquants</button><button id="applyMapping">Enregistrer le mapping</button></div><div class="grid">' +
      Object.entries(schemas)
        .map(([k, s]) => {
          const c = draft[k] || { fields: {} };
          return (
            `<fieldset><legend>${esc(s.label)}</legend><label>Nom du niveau / type<input data-kind-label="${k}" value="${esc(c.label || "")}" placeholder="${esc(defaultNames[k])}"></label><label>Table<select data-map="${k}" data-field="table">${options(
              tables.map((t) => [t.tableId, t.label || t.tableId]),
              c.table,
            )}</select></label>` +
            s.fields
              .map(
                (f) =>
                  `<label>${esc(["ResponsableDiPSi", "ParticipantsInternes", "ParticipantsExternes"].includes(f) ? fieldLabel(k, f) : f)}${f === "Titre" ? " *" : ""}<select data-map="${k}" data-field="${f}">${options(
                    meta
                      .filter(
                        (x) =>
                          x.table === c.table &&
                          (!x.colId.startsWith("gristHelper_") ||
                            x.colId === c.fields?.[f]),
                      )
                      .map((x) => [
                        x.colId,
                        (x.label || x.colId) +
                          (x.label && x.label !== x.colId
                            ? ` [${x.colId}]`
                            : ""),
                      ]),
                    c.fields?.[f],
                  )}</select></label>${f === "Avancement" ? `<label><input type="checkbox" data-progress-base="${k}" ${c.progressBaseOne !== false ? "checked" : ""}> Sur base 1 (0,1 = 10 % ; sinon 0,1 = 0,1 %)</label>${c.table && !c.fields?.Avancement && !meta.some((m) => m.table === c.table && m.colId === "Avancement") ? `<button type="button" data-create-progress="${k}">Créer la colonne Avancement</button>` : ""}` : ""}<input class="field-label" data-label-kind="${k}" data-label-field="${f}" value="${esc(c.fieldLabels?.[f] || "")}" placeholder="Libellé affiché : ${esc(fieldLabel(k, f))}" aria-label="Libellé ${k}.${f}">`,
              )
              .join("") +
            `<div class="extra-mapping">${(c.extraFields || [])
              .map(
                (extra) =>
                  `<div class="extra-map-row"><input data-extra-label="${extra.id}" data-extra-kind="${k}" value="${esc(extra.label || "")}" placeholder="Libellé du champ"><select data-map="${k}" data-field="${extra.id}">${options(
                    meta
                      .filter(
                        (m) =>
                          m.table === c.table &&
                          (!m.colId.startsWith("gristHelper_") ||
                            m.colId === c.fields?.[extra.id]),
                      )
                      .map((m) => [
                        m.colId,
                        (m.label || m.colId) +
                          (m.label && m.label !== m.colId
                            ? ` [${m.colId}]`
                            : ""),
                      ]),
                    c.fields?.[extra.id],
                  )}</select><button type="button" data-remove-extra="${extra.id}" data-extra-kind="${k}">Retirer</button></div>`,
              )
              .join(
                "",
              )}<button type="button" data-add-extra="${k}">+ Champ supplémentaire</button></div></fieldset>`
          );
        })
        .join("") +
      teamMapping + "</div>";
    const closeMapping=document.createElement("button");
    closeMapping.type="button";closeMapping.className="phone-only";closeMapping.textContent="Fermer le mapping";
    closeMapping.onclick=()=>{$("mapping").hidden=true;};
    $("mappingContent").prepend(closeMapping);
    instanceManager.renderMapping($("mappingContent").querySelector(".grid"),
      meta.find(c=>c.table===draft.notes?.table && c.colId===draft.notes?.fields?.Instance), draft.team?.table);

  }
  function linkValue(target, r, sourceKind, field) {
    const type = col(sourceKind, field)?.type || "";
    if (/^Ref(List)?:/.test(type)) return r.id;
    const code = val(target, r, "Code");
    if (!code)
      throw Error(
        "Mappez Code dans " +
          schemas[target].label +
          " ou utilisez une référence Grist.",
      );
    return code;
  }
  const pointRefFields = { projects: "Projets", streams: "Chantiers", tasks: "Taches" };
  function meetingMentionSchema(kind) {
    if (kind === "actions") {
      const comment = col(kind, "Commentaire");
      return JSON.stringify([kind, cfg(kind).tableRef, cfg(kind).table, comment?.id, comment?.colId, comment?.type, !!comment?.isFormula,
        ...Object.keys(actionDirectFields).map(target => {
          const column = actionDirectColumn(target);
          return [target, cfg(target).tableRef, cfg(target).table, column?.id, column?.colId, !!column?.isFormula,
            ...(actionMentionField(target) ? [actionDirectFields[target], column.type] : [])];
        })]);
    }
    return JSON.stringify([kind, ...["notes", "points", "projects", "streams", "tasks"].map(k => [
      k, cfg(k).tableRef || cfg(k).table, cfg(k).table,
      ...["Titre", "Nom", "Contenu", "Decision", "Code", "NoteOrigine", "Projets", "Chantiers", "Taches", "Ordre"].map(f => {
        const m = col(k, f); return [f, m?.id, m?.colId, m?.type, !!m?.isFormula];
      }),
    ])]);
  }
  function meetingForwardSchema() {
    const column = forwardedPointColumn();
    return column && !column.isFormula
      ? JSON.stringify([cfg("notes").tableRef, cfg("notes").table, column.id, column.colId, column.type])
      : null;
  }
  function meetingTodoOptions() {
    const title = col("actions", "Titre"), origin = col("actions", "NoteOrigine");
    if (!cfg("actions").table || cfg("actions").table === cfg("notes").table ||
        title?.type !== "Text" || title.isFormula || !origin || origin.isFormula ||
        !["Text", "Ref:" + cfg("notes").table, "RefList:" + cfg("notes").table].includes(origin.type)) return null;
    const owner = col("actions", "Responsable"), date = col("actions", "DateFin");
    const fields = ["Titre", "NoteOrigine", "PointOrigine", "Responsable", "DateFin", "Commentaire", "Code"];
    const schema = JSON.stringify([cfg("actions").tableRef, cfg("actions").table, cfg("team").table,
      ...fields.map(field => {
        const m = col("actions", field);
        return [m?.id, m?.colId, m?.type, !!m?.isFormula];
      })]);
    return { schema,
      owners: isTeamReference(owner) && !owner.isFormula ? tableRows(cfg("team").table)
        .map(row => ({ id: row.id, label: teamChoice(row) })).sort((a, b) => a.label.localeCompare(b.label, "fr")) : null,
      ownerDefault: !!window.workspaceDefaults?.isAccountDefault("actions", "Responsable", owner,
        cfg("team").table, cfg("team").fields?.Email),
      date: !!date && !date.isFormula && /^(Text|Date.*)$/.test(date.type),
    };
  }
  function futureMeetingSchema() {
    const instance = col("notes", "Instance");
    const title = col("notes", "Titre");
    if (!meetingForwardSchema() || !instance || instance.isFormula ||
        !/^(?:Ref(?:List)?:.+|Choice|Text)$/.test(instance.type) ||
        !title || (!title.isFormula && title.type !== "Text")) return null;
    return JSON.stringify(["Instance", "Date", "Etat", "Titre", "Code"].map(field => {
      const m = col("notes", field);
      return [m?.id, m?.colId, m?.type, !!m?.isFormula, m?.widgetOptions];
    }));
  }
  function canSuggestMeeting(note) {
    const state = displayValue("notes", note, "Etat");
    return !inactive("notes", note) && !closed("notes", note) &&
      !closed("notes", note, "Etat") && !["tenue", "archivee", "archive"].includes(norm(state));
  }
  function futureMeetingOptions(meetings, rowsById) {
    const schema = futureMeetingSchema();
    if (!schema) return null;
    const instance = col("notes", "Instance");
    const reference = /^Ref/.test(instance.type);
    let options = [];
    if (reference) {
      options = tableRows(instance.type.split(":")[1])
        .filter(row => !instanceManager.archived(row.id)).map(row => [row.id, refText(instance, row.id, null)]);
    } else if (instance.type === "Choice") {
      try { options = (JSON.parse(instance.widgetOptions || "{}").choices || []).map(value => [value, value]); }
      catch {}
    } else {
      options = (data.notes || []).map(row => val("notes", row, "Instance"))
        .filter(value => typeof value === "string" && value.trim()).map(value => [value, value]);
    }
    const date = col("notes", "Date");
    return {
      schema, canSetDate: !!date && !date.isFormula && /^(Text|Date.*)$/.test(date.type),
      instances: [...new Map(options)].sort((a,b) => a[1].localeCompare(b[1], "fr", {numeric:true})).map(([value,label]) => ({value,label})),
      sessions(value) {
        const today = localToday();
        return meetings.filter(meeting => {
          const note = rowsById.get(meeting.id);
          const status = norm(displayValue("notes", note, "Etat"));
          return meeting.suggestible && values(val("notes", note, "Instance")).includes(value) &&
            (meeting.date ? meeting.date >= today : !status || status === "brouillon");
        }).sort((a,b) => (a.date || "9999").localeCompare(b.date || "9999"));
      },
    };
  }
  function actionMentionTextColumn(row) {
    const comment = col("actions", "Commentaire");
    if (!comment || comment.isFormula) return null;
    if (comment.type === "Text" || comment.type === "Any" && typeof val("actions", row, "Commentaire") === "string")
      return comment;
    return null;
  }
  function actionMentionMappingHint(kind) {
    return relationLabel(actionDirectFields[kind]) + " : mappez une référence modifiable vers « " + (cfg(kind).table || kindLabels[kind]) + " ».";
  }
  function actionMentionHelp(form, content, text) {
    const help = document.createElement("p");
    help.id = "actionMentionHelp";
    help.className = "mention-hint";
    help.textContent = text;
    if (content) {
      content.after(help);
      content.setAttribute("aria-describedby", help.id);
    } else {
      const slot = form.querySelector('[data-slot="Commentaire"], [data-readonly-field="Commentaire"]');
      if (slot) slot.after(help);
      else $("fields").append(help);
    }
  }
  function createMeetingComposer(k, r) {
    if (!["notes", "points", "actions"].includes(k)) return null;
    const textField = k === "actions" ? "Commentaire" : "Contenu";
    const form = $("editForm"), content = form.elements.namedItem(textField);
    if (k === "actions") {
      if (!content || !actionMentionTextColumn(r)) {
        actionMentionHelp(form, content, "Pour utiliser @ dans une action, mappez Commentaire vers une colonne Texte modifiable de la table Actions.");
        return null;
      }
      if (!multiActionLinks()) {
        actionMentionHelp(form, content, "Pour utiliser @, mappez Projet, Chantier ou Tâche dans Actions vers une colonne Liste de références de la table correspondante.");
        return null;
      }
      if (!Object.keys(actionDirectFields).some(actionMentionField)) {
        actionMentionHelp(form, content, "Pour utiliser @, mappez Projet, Chantier ou Tâche dans Actions vers une référence modifiable.");
        return null;
      }
    } else if (!content || col(k, textField)?.type !== "Text" || col(k, textField)?.isFormula) return null;
    const writable = field => col("points", field)?.type === "Text" && !col("points", field).isFormula;
    const origin = col("points", "NoteOrigine");
    const canCreate = !!cfg("points").table && writable("Titre") && writable("Contenu") && origin && !origin.isFormula &&
      (origin.type === "Text" || /^(Ref|RefList):/.test(origin.type) && origin.type.split(":")[1] === cfg("notes").table);
    const todo = k === "notes" ? meetingTodoOptions() : null;
    if (k === "notes" && !canCreate) {
      const help = document.createElement("p"); help.className = "mention-hint";
      help.textContent = "Pour utiliser @, mappez Points.Titre et Points.Contenu en Texte modifiable, ainsi que Points.NoteOrigine vers les réunions. Les notes générales restent utilisables.";
      content.after(help);
      if (!todo) return null;
    }
    const candidates = [], byRef = new Map();
    for (const kind of Object.keys(pointRefFields)) for (const row of [...(data[kind] || [])].sort((a, b) => compareTrackingRows(kind, a, b))) {
      const parents = kind === "projects" ? [] : kind === "streams" ? targets(kind, row, "Projet").map(p => ["projects", p]) :
        targets(kind, row, "Chantier").flatMap(s => [...targets("streams", s, "Projet").map(p => ["projects", p]), ["streams", s]]);
      const path = [...parents.map(([kind, row]) => title(kind, row)), title(kind, row)].join(" › ");
      const name = title(kind, row), code = val(kind, row, "Code");
      const dates = [["DateDebut", "Début"], ["DateFin", "Fin"]].flatMap(([field, label]) => {
        const day = dateText(val(kind, row, field));
        return day ? [label + " : " + (/^\d{4}-\d{2}-\d{2}$/.test(day) ? day.split("-").reverse().join("/") : day)] : [];
      }).join(" · ");
      const entry = { kind, id: row.id, path, dates, label: (cfg(kind).label || schemas[kind].label) + " — " + name,
        ancestors: [...new Set(parents.map(([kind, row]) => kind + ":" + row.id))], ownSearch: name + " " + code,
        suggestible: !inactive(kind, row) && !closed(kind, row),
        search: path + " " + code + " " + parents.map(([kind, row]) => val(kind, row, "Code")).join(" ") };
      byRef.set(kind + ":" + row.id, entry);
      candidates.push(entry);
    }
    const refsFor = row => Object.entries(pointRefFields).flatMap(([kind, field]) => targets("points", row, field).map(r => ({ kind, id: r.id })));
    const unresolved = (row, kind) => {
      const field = pointRefFields[kind], m = col("points", field);
      const raw = values(val("points", row, field)).flatMap(v => m?.type === "Text" && typeof v === "string" ? v.split(",").map(v => v.trim()) : [v]).filter(v => v !== 0 && v !== "");
      return raw.length !== targets("points", row, field).length;
    };
    const blocks = k === "notes" && canCreate && r ? ordered("points").filter(p => !inactive("points", p) && has("points", p, "NoteOrigine", r)).map(p => ({
      uid: "point:" + p.id, id: p.id, title: String(val("points", p, "Titre")), content: String(val("points", p, "Contenu")),
      decision: String(val("points", p, "Decision")), refs: refsFor(p), baseRefs: refsFor(p), base: structuredClone(p),
      lockedRefs: Object.keys(pointRefFields).filter(kind => unresolved(p, kind)),
    })) : [];
    const readRefs = () => Object.entries(pointRefFields).flatMap(([kind, field]) => {
      const select = form.elements.namedItem(field);
      return select ? [...select.selectedOptions].filter(o => Number(o.value) > 0).map(o => ({kind, id: Number(o.value)})) : r ? targets("points", r, field).map(row => ({kind, id: row.id})) : [];
    });
    const forwardSchema = k === "notes" && canCreate ? meetingForwardSchema() : null;
    const forwardMeetings = new Map(forwardSchema ? (data.notes || [])
      .filter(note => note.id !== r?.id && !inactive("notes", note)).map(note => [note.id, note]) : []);
    const meetings = [...forwardMeetings.values()].map(note => {
      const date = dateText(val("notes", note, "Date"));
      const [year, month, day] = date.split("-");
      const localDate = day ? [day, month, year].join("/") : date;
      const label = title("notes", note);
      const instance = displayValue("notes", note, "Instance");
      return { id: note.id, label, path: localDate, date, instance, suggestible: canSuggestMeeting(note),
        group: instance ? "instance:" + JSON.stringify(values(val("notes", note, "Instance"))) : "",
        search: [label, localDate, instance, date, val("notes", note, "Code")].join(" ") };
    }).sort((a, b) => b.date.localeCompare(a.date) || a.label.localeCompare(b.label, "fr"));
    const alreadyForwarded = new Map([...forwardMeetings.values()].map(note => [
      note.id, new Set(values(val("notes", note, "PointsReportes")).map(Number)),
    ]));
    const composer = MeetingMentions.create({ kind: k, form, content, enabled: true, schema: meetingMentionSchema(k), candidates, blocks,
      linkedActions: k === "notes" && r ? linkedNoteContent(val(k, r, "Contenu"), true) : "",
      detach: k === "notes" ? detachMeetingEditor : null,
      forwardSchema, meetings, today: localToday, todo, searchableSelect, pointEnabled: k !== "notes" || canCreate,
      future: forwardSchema ? futureMeetingOptions(meetings, forwardMeetings) : null,
      linkHint: k === "actions" ? actionMentionMappingHint : undefined,
      canForward: (id, block) => !block?.id || !alreadyForwarded.get(id)?.has(block.id),
      writable, hasField: field => !!col("points", field), label: ref => byRef.get(ref.kind + ":" + ref.id)?.path,
      canLink(kind, block) {
        if (k === "actions") return !!actionMentionField(kind);
        const m = col("points", pointRefFields[kind]);
        return !!m && !m.isFormula && (m.type === "Text" || m.type === "RefList:" + cfg(kind).table || m.type === "Ref:" + cfg(kind).table) &&
          !(block ? block.lockedRefs?.includes(kind) : k === "points" && r && unresolved(r, kind));
      },
      linkLimit: kind => {
        if (k === "actions") return col(k, actionMentionField(kind))?.type.startsWith("Ref:") ? 1 : Infinity;
        return col("points", pointRefFields[kind])?.type === "Ref:" + cfg(kind).table ? 1 : Infinity;
      },
      occupiedRefs: k === "actions" ? () => Object.keys(actionDirectFields).flatMap(kind => {
        const control = form.elements.namedItem(actionMentionField(kind));
        return control ? [...control.selectedOptions].filter(option => Number(option.value) > 0)
          .map(option => ({kind, id: Number(option.value)})) : [];
      }) : undefined,
      initialRefs: k === "points" ? readRefs() : [], readRefs,
      writeRefs(refs) {
        for (const [kind, field] of Object.entries(pointRefFields)) {
          const select = form.elements.namedItem(field); if (!select) continue;
          const ids = new Set(refs.filter(ref => ref.kind === kind).map(ref => String(ref.id)));
          if (select.dataset.hierarchyOptions) select.innerHTML = select.dataset.hierarchyOptions;
          for (const id of ids) if (![...select.options].some(o => o.value === id)) {
            const row = (data[kind] || []).find(r => r.id === Number(id));
            select.add(new Option(row ? title(kind, row) : "Élément non retrouvé #" + id, id));
          }
          for (const option of select.options) option.selected = ids.has(option.value);
          select.dataset.hierarchyOptions = select.innerHTML;
          select.dispatchEvent(new Event("change"));
        }
      },
    });
    if (composer && k === "notes") {
      const section = form.querySelector("[data-meeting-points]");
      section?.querySelectorAll("[data-owned-point]").forEach(el => el.hidden = true);
      if (section && !section.querySelector(":scope > div:not([hidden])")) section.hidden = true;
    }
    return composer;
  }
  function instanceNameColumn(reference) {
    if (!reference || reference.isFormula || !/^Ref(List)?:/.test(reference.type)) return null;
    const table = reference.type.split(":")[1];
    if (!tables.some(item => item.tableId === table) || Object.values(mapping).some(item => item.table === table))
      return null;
    const columns = meta.filter(column => column.table === table && column.type === "Text" && !column.isFormula);
    const visible = columns.find(column => column.id === Number(reference.visibleCol));
    if (visible) return visible;
    if (Number(reference.visibleCol)) return null;
    const names = columns.filter(column => ["nom", "titre", "libelle", "intitule", "instance"].includes(norm(column.colId)));
    return names.length === 1 ? names[0] : null;
  }
  function addInstanceCreator() {
    const select = $("editForm").elements.namedItem("Instance");
    if (!select || !/^Ref(List)?:/.test(col("notes", "Instance")?.type || "")) return;
    const picker = select.closest(".reference-picker");
    if (!picker) return;
    const column = instanceNameColumn(col("notes", "Instance"));
    const block = document.createElement("div");
    block.className = "instance-creator";
    (picker.closest("label") || picker).after(block);
    if (!column) {
      block.textContent = "Pour créer une instance ici, utilisez une table d’instances dédiée et affichez une colonne Texte modifiable dans la référence.";
      return;
    }
    block.innerHTML = `
      <button type="button" aria-expanded="false" aria-controls="instanceCreatorFields">Créer une instance…</button>
      <div id="instanceCreatorFields" hidden>
        <label>Nom de l’instance<input type="text" maxlength="200"></label>
        <div class="actions"><button type="button" data-instance-save>Enregistrer l’instance</button><button type="button" data-instance-cancel>Annuler</button></div>
        <small>L’instance sera enregistrée immédiatement. La réunion reste dans son formulaire.</small>
      </div>
      <p role="status"></p>`;
    const toggle = block.querySelector("button");
    const fields = block.querySelector("#instanceCreatorFields");
    const input = fields.querySelector("input");
    const submit = fields.querySelector("[data-instance-save]");
    const cancel = fields.querySelector("[data-instance-cancel]");
    const status = block.querySelector("[role=status]");
    // Keep focus in the name field: focusing a button near the bottom of an inline
    // form can scroll it away between pointerdown and click.
    for (const button of [submit, cancel]) button.addEventListener("mousedown", event => event.preventDefault());
    function show(open) {
      fields.hidden = !open;
      toggle.setAttribute("aria-expanded", String(open));
      if (open) input.focus();
      else toggle.focus();
    }
    toggle.onclick = () => { if (!busy) show(fields.hidden); };
    cancel.onclick = () => { if (!busy) { input.value = ""; status.textContent = ""; show(false); } };
    submit.onclick = async () => {
      if (busy || !editionEnabled || demo) return;
      const name = input.value.trim();
      if (!name) {
        status.textContent = "Saisissez un nom d’instance.";
        input.focus();
        return;
      }
      busy = true;
      toggle.disabled = submit.disabled = cancel.disabled = input.disabled = $("save").disabled = true;
      status.textContent = "Enregistrement de l’instance…";
      let success = false;
      try {
        await refreshMetadata();
        const current = instanceNameColumn(col("notes", "Instance"));
        if (!current || current.id !== column.id || current.table !== column.table || current.colId !== column.colId)
          throw Error("Le mapping de l’instance a changé. Rouvrez le formulaire de réunion.");
        const instances = rows(await grist.docApi.fetchTable(column.table));
        const nameKey = value => String(value ?? "").trim().toLocaleLowerCase("fr");
        const matches = instances.filter(row => nameKey(row[column.colId]) === nameKey(name));
        if (matches.length > 1) throw Error("Plusieurs instances portent ce nom. Sélectionnez la bonne instance dans la liste.");
        let instance = matches[0];
        if (!instance) {
          const result = await grist.docApi.applyUserActions([["AddRecord", column.table, null, { [column.colId]: name }]]);
          const id = result?.retValues?.[0] ?? (Array.isArray(result) ? result[0] : null);
          if (!Number.isInteger(id) || id <= 0)
            throw Error("Grist n’a pas confirmé l’identifiant. Réessayez pour retrouver l’instance par son nom.");
          instance = { id, [column.colId]: name };
          instances.push(instance);
        }
        refRows.set(column.table, instances);
        currentTrackingIndex().searchText.clear();
        const label = String(instance[column.colId] || name);
        const option = [...select.options].find(item => item.value === String(instance.id));
        if (!option) select.add(new Option(label, String(instance.id)));
        else option.textContent = label;
        if (select.multiple) [...select.options].find(item => item.value === String(instance.id)).selected = true;
        else select.value = String(instance.id);
        select.dispatchEvent(new Event("change", { bubbles: true }));
        input.value = "";
        success = true;
        status.textContent = matches.length ? "Instance existante sélectionnée." : "Instance créée et sélectionnée.";
      } catch (error) {
        status.textContent = "Création impossible : " + error.message;
      } finally {
        busy = false;
        toggle.disabled = submit.disabled = cancel.disabled = input.disabled = $("save").disabled = false;
        if (success) show(false);
        else input.focus();
      }
    };
    input.addEventListener("keydown", event => {
      if (event.key === "Enter") {
        event.preventDefault();
        submit.click();
      }
    });
  }
  function openEditor(k, r = null, forwardedPoint = null, { reparent = false } = {}) {
    if(!window.NoteWindows?.child && k === "notes" && r && NoteWindows.focus("notes:"+r.id)) {
      message("Cette réunion est déjà ouverte dans sa fenêtre de prise de notes.");return;
    }
    if (r && archived(k, r)) {
      message("Restaurez cet élément avant de le modifier.");
      return;
    }
    if (
      k === "actions" &&
      !r &&
      selection?.k === "points" &&
      !cfg("actions").fields?.PointOrigine
    ) {
      message(
        "Ajoutez la colonne PointOrigine dans Actions puis mappez-la pour créer une action issue d’un point.",
        true,
      );
      return;
    }
    if (r && transformed(k, r)) {
      message("Cet élément a été transformé ; modifiez son nouvel élément.");
      return;
    }
    if (!editionEnabled || moving) {
      message("Activez le mode Édition pour modifier les données.");
      return;
    }
    if (demo) {
      message(
        "La démonstration est en lecture seule. Connectez le widget à Grist pour modifier les données.",
      );
      return;
    }
    if (!cfg(k).table || !cfg(k).fields?.Titre) {
      message(
        "Mappez la table et le titre de " +
          schemas[k].label +
          " avant de créer ou modifier.",
        true,
      );
      return;
    }
    if (r && !Number.isFinite(Number(r.id))) {
      message(
        "La ligne sélectionnée n’est plus disponible. Actualisez les données.",
        true,
      );
      return;
    }
    editing = { k, r: r ? structuredClone(r) : null, forwardedPointId: forwardedPoint?.id, reparent };
    updateHistoryControls();
    $("editorTitle").textContent =
      (r ? "Modifier — " : "Créer — ") + schemas[k].label;
    $("editError").textContent = "";
    const context =
      selection && (data[selection.k] || []).find((x) => x.id === selection.id);
    $("fields").innerHTML = fieldsFor(k)
      .filter(
        (f) =>
          cfg(k).fields?.[f] &&
          !col(k, f)?.isFormula &&
          !(r && f === "Code") &&
          !(r && !reparent && isHierarchyParentField(k, f)) &&
          (f !== "PointsReportes" || forwardedPointColumn()) &&
          !["Archive", "Transforme", "ActionOrigine", "TacheOrigine"].includes(
            f,
          ),
      )
      .map((f) => {
        let v = r ? val(k, r, f) : "";
        if (forwardedPoint && f === "Instance") {
          const source = targets("points", forwardedPoint, "NoteOrigine")[0];
          if (source) v = val("notes", source, "Instance");
        }
        if (!r && f === "Code") {
          const prefix = {
            projects: "P",
            streams: "C",
            tasks: "T",
            notes: "N",
            points: "D",
            actions: "A",
          }[k];
          const used = new Set(
            (data[k] || []).map((x) => String(val(k, x, "Code"))),
          );
          let n = 1;
          while (used.has(prefix + String(n).padStart(3, "0"))) n++;
          v = prefix + String(n).padStart(3, "0");
        }
        const m = col(k, f),
          type = m?.type || "",
          target = links[k]?.[f];
        let input;
        if (target) {
          const rows = (data[target] || []).filter(
            (x) =>
              !inactive(target, x) ||
              (r && targets(k, r, f).some((t) => t.id === x.id)),
          );
          let selected = r ? targets(k, r, f).map((x) => x.id) : [];
          const sourceLinks = values(v)
            .flatMap((x) =>
              isMultiLink(k, f) && typeof x === "string"
                ? x.split(",").map((s) => s.trim())
                : [x],
            )
            .filter((x) => x !== 0);
          const unresolved = !!r && sourceLinks.length !== selected.length;
          if (!r && context && target === selection.k && f !== "PointsReportes") selected = [context.id];
          if (f === "PointsReportes" && forwardedPoint) selected = [forwardedPoint.id];
          input =
            `<select name="${f}" ${isMultiLink(k, f) ? "multiple" : ""}><option value="">— Aucun —</option>${unresolved ? '<option value="unresolved" selected>Lien non reconnu — choisir le rattachement</option>' : ""}` +
            rows
              .map(
                (x) =>
                  `<option value="${x.id}" ${selected.includes(x.id) ? "selected" : ""}>${esc(title(target, x))}${target === "tasks" ? esc(" — " + (targets("tasks", x, "Chantier")[0] ? title("streams", targets("tasks", x, "Chantier")[0]) : "Sans chantier")) : ""}</option>`,
              )
              .join("") +
            "</select>";
        } else if (
          (f.startsWith("Date")) ||
          type.startsWith("Date")
        )
          input = `<input type="date" name="${f}" value="${esc(dateText(v))}">`;
        else if (!["Code", "Avancement", "Ordre"].includes(f) && (type === "Text" || type === "Any" && typeof v === "string" || !type && textareas.has(f)))
          input = `<textarea rows="1" name="${f}" ${f === "Titre" ? "required" : ""}>\n${esc(v)}</textarea>`;
        else if (type === "Choice" || type === "ChoiceList") {
          let choices = [];
          try {
            choices = JSON.parse(m.widgetOptions || "{}").choices || [];
          } catch {}
          const selected = type === "ChoiceList" ? values(v) : [v];
          for (const value of selected)
            if (value !== "" && !choices.includes(value)) choices.push(value);
          input =
            `<select name="${f}" ${type === "ChoiceList" ? "multiple" : ""}><option value=""></option>` +
            choices
              .map(
                (x) =>
                  `<option ${selected.includes(x) ? "selected" : ""}>${esc(x)}</option>`,
              )
              .join("") +
            "</select>";
        } else if (/^Ref/.test(type)) {
          const refTable = type.split(":")[1],
            rows = tableRows(refTable),
            selected = values(v).map(Number);
          const directory = isTeamReference(m);
          input =
            `<select name="${f}" ${type.startsWith("RefList:") ? "multiple" : ""}><option value="">${!r && m.formula && window.workspaceDefaults?.fields.some(([kind, field]) => kind === k && field === f) ? "Valeur par défaut Grist" : "— Aucun —"}</option>` +
            rows
              .map(
                (row) =>
                  `<option value="${row.id}" ${selected.includes(row.id) ? "selected" : ""} ${directory ? `data-search="${esc(teamSearch(row))}"` : ""}>${esc(directory ? teamChoice(row) : refText(m, row.id, null))}</option>`,
              )
              .join("") +
            "</select>";
        } else if (type === "Bool")
          input = `<input type="checkbox" name="${f}" ${v === true ? "checked" : ""}>`;
        else if (f === "Avancement")
          input = `<input name="Avancement" type="text" inputmode="decimal" value="${esc(v)}" aria-describedby="progressHelp">`;
        else if (f === "Ordre" || /^(Numeric|Int)$/.test(type))
          input = `<input name="${f}" type="number" step="any"  value="${esc(v)}">`;
        else
          input = `<input name="${f}" ${f === "Titre" ? "required" : ""} value="${esc(v)}">`;
        return `<label>${esc(fieldLabel(k, f))}${f === "Avancement" ? `<small id="progressHelp">${progressBaseOne(k) ? "Sur base 1 : 0 à 1 ; 0,1 = 10 %" : "Sur base 100 : 0 à 100 ; 0,1 = 0,1 %"}. Virgule ou point acceptés.</small>` : ""}${input}</label>`;
      })
      .join("");
    if (r) {
      renderDetail(true);
      const controls = [...$("fields").children];
      const editableFields = new Set(
        controls.map((label) => label.querySelector("[name]")?.name),
      );
      const form = $("editForm");
      const display = document.createElement("div");
      display.className = "inline-content";
      while ($("detail").firstChild) display.append($("detail").firstChild);
      display
        .querySelectorAll(
          "[data-edit], [data-new], [data-removal], [data-convert]",
        )
        .forEach((x) => x.remove());
      const extras = document.createElement("details");
      extras.innerHTML = "<summary>Autres champs</summary>";
      extras.open = true;
      for (const label of controls) {
        const control = label.querySelector("[name]");
        const slot =
          control && display.querySelector(`[data-slot="${control.name}"]`);
        if (slot) {
          slot.replaceChildren(control);
          if (control.name === "Avancement") {
            const help = label.querySelector("small");
            if (help) slot.append(help);
          }
          control.setAttribute("aria-label", fieldLabel(k, control.name));
        } else extras.append(label);
      }
      for (const field of fieldsFor(k)) {
        if (!cfg(k).fields?.[field] || editableFields.has(field) || isHierarchyParentField(k, field)) continue;
        const slot = display.querySelector(`[data-slot="${field}"]`);
        const badge = '<small class="muted"> (lecture seule)</small>';
        if (slot) slot.insertAdjacentHTML("beforeend", badge);
        else {
          const label = document.createElement("label");
          label.dataset.readonlyField = field;
          label.innerHTML = `${esc(fieldLabel(k, field))}<span>${esc(displayValue(k, r, field)) || "Non renseigné"}</span>${badge}`;
          extras.append(label);
        }
      }
      $("fields").replaceChildren(display);
      if (extras.children.length > 1) $("fields").append(extras);
      $("editorTitle").textContent = "Modification";
      $("cancel").textContent = "Annuler";
      $("detail").append(form);
      editing.inline = true;
      form.querySelector('[name="Titre"]')?.focus();
    } else {
      $("cancel").textContent = "Annuler";
      $("editor").dataset.kind = k;
      $("editor").showModal();
    }
    for (const control of $("editForm").querySelectorAll("[name]"))
      control.dataset.initialValue = JSON.stringify(
        control.type === "checkbox"
          ? control.checked
          : control.multiple
            ? [...control.selectedOptions].map((o) => o.value)
            : control.value,
      );
    if (!r && k === "notes" && meetingGuestColumn()) {
      const help = document.createElement("small");
      help.className = "muted";
      help.textContent = "Le compte Grist connecté est ajouté aux participants internes à l’enregistrement.";
      $("editForm").elements.namedItem("ParticipantsInternes")?.closest("label")?.append(help);
    }
    syncHierarchy("", !r);
    searchableEditorFields(k);
    if (k === "notes" && !window.NoteWindows?.child) { addInstanceCreator(); instanceManager.attach($("editForm"), !r); }
    const origin = $("editForm").elements.namedItem("PointOrigine");
    if (k === "actions" && origin?.value)
      origin.dispatchEvent(new Event("change", { bubbles: true }));
    meetingComposer = createMeetingComposer(k, r);
    const draftText = k === "notes" ? ["Titre", "Contenu", "Nom"] :
      k === "points" ? ["Titre", "Contenu", "Decision"] :
      k === "actions" && meetingComposer ? ["Titre", "Commentaire"] : [];
    const draftFields = draftText.flatMap(field => {
      const m = col(k, field), control = $("editForm").elements.namedItem(field);
      const draftable = k === "actions" && field === "Commentaire" ? actionMentionTextColumn(r) : m?.type === "Text" && !m.isFormula;
      return draftable && control ? [{ field, ref: m.id, control, base: control.value }] : [];
    });
    noteDrafts.start({ scope: noteDraftScope, table: cfg(k).tableRef || cfg(k).table,
      row: r?.id, context: k === "points" ? $("editForm").elements.namedItem("NoteOrigine")?.value || "" : "",
      fields: draftFields, extension: meetingComposer?.draft });
  }
  let detachedDirty=false, detachedBaseline="", detachedStarted=false;
  function captureNoteEditor() {
    const controls=Array.from($("editForm").elements).filter(el=>el.name).map(el=>({
      name:el.name,value:el.type==="checkbox"?el.checked:el.multiple?Array.from(el.selectedOptions).map(o=>o.value):el.value,
      initial:el.dataset.initialValue,
    }));
    const extension=meetingComposer?.draft.capture() || null;
    return {record:structuredClone(editing?.r || null),controls,extension,scope:noteDraftScope,
      forwardedPointId:editing?.forwardedPointId || null, draftKeys:noteDrafts.transferKeys(),
      dirty:controls.some(c=>c.name!=="Contenu" && c.initial!==JSON.stringify(c.value)) || noteDrafts.textChanged() || !!extension};
  }
  function noteFingerprint() {const state=captureNoteEditor();return JSON.stringify([state.controls.map(c=>[c.name,c.value]),state.extension]);}
  function detachMeetingEditor() {
    if(busy || editing?.k!=="notes")return;
    if(noteDrafts.flush()!==true)throw Error("Le stockage du brouillon local est indisponible. Copiez vos notes avant d’ouvrir une autre fenêtre.");
    const source=editing, signature=mappingSignature(mapping), payload=captureNoteEditor();
    payload.options={[optionKey]:structuredClone(mapping),[HierarchySort.key]:hierarchySort};
    const unavailable=()=>{
      busy=false;meetingComposer?.lock(false);noteDrafts.lock(false);
      $("editError").textContent="La fenêtre n’a pas confirmé la reprise des notes. Le formulaire d’origine et son brouillon sont conservés.";
    };
    const opened=NoteWindows.open(payload,{
      release(){if(editing!==source)throw Error("Le formulaire d’origine a changé. Rouvrez la fenêtre.");
        busy=false;meetingComposer?.lock(false);noteDrafts.lock(false);noteDrafts.saved();endEdit();},
      failed:unavailable,ping:()=>true,changed:async()=>{if(!editing)await load();},
      getDocName:()=>grist.docApi.getDocName(),fetchTable:table=>grist.docApi.fetchTable(table),
      getOption:key=>[optionKey,HierarchySort.key,"projectWorkspaceInstancesV1"].includes(key)?grist.getOption(key):undefined,
      async applyUserActions(actions,ready){
        if(!ready)throw Error("Attendez la reprise complète de la prise de notes.");
        if(mappingSignature(mapping)!==signature)throw Error("Le mapping a changé dans le widget. Le brouillon est conservé : copiez vos notes puis rouvrez la réunion.");
        const allowed=[cfg("notes").table,cfg("points").table,cfg("actions").table].filter(Boolean);
        if(!Array.isArray(actions)||!actions.length||actions.some(a=>!Array.isArray(a)||!["AddRecord","UpdateRecord"].includes(a[0])||!allowed.includes(a[1])))
          throw Error("Cette fenêtre est réservée à l’enregistrement des notes, points et actions.");
        const result=await grist.docApi.applyUserActions(actions);if(!editing)load();return result;
      },
    });
    if(opened){busy=true;noteDrafts.lock(true);meetingComposer?.lock(true);}
  }
  function mountDetachedNote() {
    const form=$("editForm"), content=form.elements.namedItem("Contenu");
    if(!content || !meetingComposer)throw Error("Mappez le contenu de la réunion en Texte modifiable pour utiliser cette fenêtre.");
    $("editor").close();$("detail").append(form);$("detail").hidden=false;editing.inline=true;
    let area=form.querySelector(".standalone-note-body");if(!area){area=document.createElement("section");area.className="standalone-note-body";form.append(area);}
    area.append(content.closest(".note-editor-shell"), form.querySelector(".meeting-mentions"));
    let connection=$("detachedConnection");if(!connection){connection=document.createElement("p");connection.id="detachedConnection";connection.setAttribute("role","status");$("noteDraftPanel").before(connection);}
    const nameField=form.elements.namedItem("Titre") || form.elements.namedItem("Nom");
    const label=nameField?.value || (editing.r ? title("notes",editing.r) : "Nouvelle réunion");
    if(!editing.r && nameField) {
      let nameLabel=form.querySelector(".standalone-meeting-title");
      if(!nameLabel){nameLabel=document.createElement("label");nameLabel.className="standalone-meeting-title";nameLabel.textContent="Titre de la réunion";connection.after(nameLabel);}
      nameLabel.append(nameField);
      nameField.addEventListener("input",()=>{$("editorTitle").textContent=nameField.value||"Nouvelle réunion";document.title="Notes — "+(nameField.value||"Nouvelle réunion");});
    }
    $("editorTitle").textContent=label;document.title="Notes — "+label;$("cancel").textContent="Fermer";
    if(!$("noteFullscreen")){
      const full=document.createElement("button");full.id="noteFullscreen";full.type="button";full.textContent="Plein écran";
      full.onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}catch{connection.textContent="Le plein écran n’est pas disponible dans ce navigateur.";}};
      $("cancel").before(full);
    }
    const draftStatus=$("noteDraftPanel").querySelector("[role=status]");
    if(draftStatus)draftStatus.textContent=draftStatus.textContent.replace("Annuler conserve", "Fermer conserve");
    connection.textContent="Relié au widget Grist d’origine · brouillon local actif.";
    content.focus();
  }
  async function startDetachedNote() {
    const state=await NoteWindows.session();editionEnabled=true;setTrackingView("notes");
    selection=state.record?{k:"notes",id:state.record.id}:null;
    openEditor("notes",state.record,state.forwardedPointId ? (data.points||[]).find(p=>p.id===state.forwardedPointId) : null);
    if(!editing)throw Error("La réunion ne peut pas être ouverte en modification.");
    for(const field of state.controls||[]) {
      const el=$("editForm").elements.namedItem(field.name);if(!el)continue;
      if(el.type==="checkbox")el.checked=field.value;
      else if(el.multiple)Array.from(el.options).forEach(o=>o.selected=field.value.includes(o.value));
      else el.value=field.value;
      if(field.initial!==undefined)el.dataset.initialValue=field.initial;
    }
    if(state.extension)meetingComposer.draft.restore(state.extension);
    mountDetachedNote();
    $("editForm").elements.namedItem("Contenu").dispatchEvent(new Event("input",{bubbles:true}));
    if(noteDrafts.flush()!==true)throw Error("Le brouillon local ne peut pas être sécurisé. Le formulaire d’origine reste ouvert.");
    detachedDirty=state.dirty;detachedBaseline=noteFingerprint();
    NoteWindows.setCheckpoint(()=>({...captureNoteEditor(),dirty:detachedDirty||noteFingerprint()!==detachedBaseline}));
    await NoteWindows.ready();noteDrafts.hideRecovery(state.draftKeys || []);detachedStarted=true;
    window.addEventListener("beforeunload",event=>{
      noteDrafts.flush();
      if(busy || detachedDirty || noteFingerprint()!==detachedBaseline){event.preventDefault();event.returnValue="";}
    });
    setInterval(async()=>{
      if(!detachedStarted)return;
      try{await NoteWindows.connected();$("detachedConnection").classList.remove("error");}
      catch{$("detachedConnection").textContent="Connexion au widget d’origine perdue. La saisie et le brouillon local restent disponibles. Rouvrez le widget pour enregistrer dans Grist.";$("detachedConnection").classList.add("error");}
    },5000);
  }
  const editorSearchObservers = [];
  document.addEventListener("pointerdown", (event) => {
    document.querySelectorAll(".reference-picker").forEach((wrapper) => {
      if (!wrapper.contains(event.target))
        wrapper.dispatchEvent(new Event("pickerclose"));
    });
  });
  function searchableEditorFields(kind) {
    editorSearchObservers
      .splice(0)
      .forEach((observer) => observer.disconnect());
    let number = 0;
    for (const select of $("editForm").querySelectorAll("select[name]")) {
      editorSearchObservers.push(searchableSelect(select, {
        label: fieldLabel(kind, select.name),
        listId: "editor-options-" + ++number,
        leadingActions: kind === "notes" && select.name === "Instance" && instanceNameColumn(col("notes", "Instance"))
          ? [{ label: "Créer une instance…", choose: () => {
            const toggle = $("editForm").querySelector(".instance-creator > button");
            if (toggle?.getAttribute("aria-expanded") === "false") toggle.click();
            else $("editForm").querySelector("#instanceCreatorFields input")?.focus();
          } }] : [],
        placeholder: !editing?.r && select.name === "Responsable" && col(kind, "Responsable")?.formula
          ? "Choisir ou rechercher… (vous si laissé vide)"
          : "Choisir ou rechercher…",
      }));
    }
  }
  // Forms and main filters deliberately share rendering, keyboard and touch handling.
  // Form-only hierarchy: selections remain drafts until Save.
  function syncHierarchy(changed = "", infer = false) {
    if (!editing || editing.k === "actions" && multiActionLinks()) return;
    const { k, r } = editing,
      form = $("editForm");
    const inferred = editing.inferredHierarchy ||= new Set();
    if (changed) inferred.delete(changed);
    const fields = ["projects", "streams", "tasks"].map((target) =>
      Object.keys(links[k] || {}).find(
        (f) =>
          links[k][f] === target &&
          [
            "Projet",
            "Projets",
            "Chantier",
            "Chantiers",
            "Tache",
            "Taches",
          ].includes(f),
      ),
    );
    const control = (f) => f && form.elements.namedItem(f);
    const selected = (f) => {
      const el = control(f);
      return el
        ? (data[links[k][f]] || []).filter((row) =>
            [...el.selectedOptions].some((o) => o.value === String(row.id)),
          )
        : f && r
          ? targets(k, r, f)
          : [];
    };
    const assign = (f, rows) => {
      const el = control(f);
      if (!el) return;
      // Restore all options before assigning a newly inferred parent.
      if (el.dataset.hierarchyOptions)
        el.innerHTML = el.dataset.hierarchyOptions;
      const ids = new Set(rows.map((row) => String(row.id)));
      for (const o of el.options) o.selected = ids.has(o.value);
      if (!rows.length) el.value = "";
    };
    for (const f of fields) {
      const el = control(f);
      if (el && !el.dataset.hierarchyOptions)
        el.dataset.hierarchyOptions = el.innerHTML;
    }
    const [pf, sf, tf] = fields;
    const addAncestors = (field, candidates) => {
      const el = control(field);
      if (!el) return;
      const parents = [...new Map(candidates.map(parent => [parent.id, parent])).values()];
      const current = selected(field);
      if (el.multiple) {
        if (parents.length) assign(field, [...current, ...parents]);
      } else if (parents.length === 1 && (!current.length || inferred.has(field) || k === "actions")) {
        assign(field, parents);
        inferred.add(field);
      } else if (parents.length > 1 && inferred.has(field)) {
        assign(field, []);
        inferred.delete(field);
      }
    };
    if (infer || changed === sf || changed === tf) {
      const taskStreams = selected(tf).flatMap(task => targets("tasks", task, "Chantier"));
      if (tf && (infer || changed === tf) && selected(tf).length) {
        addAncestors(sf, taskStreams);
      }
      addAncestors(pf, [...selected(sf), ...taskStreams].flatMap(stream => targets("streams", stream, "Projet")));
    }
    const projects = selected(pf),
      streams = selected(sf);
    const allowed = (f, row) => {
      if (f === sf)
        return (
          !projects.length ||
          projects.some((p) => has("streams", row, "Projet", p))
        );
      if (f === tf)
        return (
          (!selected(sf).length ||
            selected(sf).some((stream) =>
              has("tasks", row, "Chantier", stream),
            )) &&
          (!projects.length || linkedProjects("tasks", row).some(project => projects.some(p => p.id === project.id)))
        );
      return true;
    };
    // A deliberate parent change clears only incompatible descendants.
    if (
      (changed === pf && projects.length) ||
      (changed === sf && streams.length)
    ) {
      for (const f of [sf, tf]) {
        if (f === changed) continue;
        const rows = selected(f).filter((row) => allowed(f, row));
        assign(f, rows);
      }
    }
    for (const f of [sf, tf]) {
      const el = control(f);
      if (!el) continue;
      const chosen = new Set([...el.selectedOptions].map((o) => o.value));
      el.innerHTML = el.dataset.hierarchyOptions;
      for (const o of [...el.options]) {
        const row = (data[links[k][f]] || []).find(
          (x) => String(x.id) === o.value,
        );
        if (row && !chosen.has(o.value) && !allowed(f, row)) o.remove();
        else o.selected = chosen.has(o.value);
      }
      if (!el.multiple && !chosen.size) el.value = "";
    }
  }
  function endEdit() {
    if (busy) return;
    noteDrafts.finish();
    meetingComposer?.destroy(); meetingComposer = null;
    editorSearchObservers
      .splice(0)
      .forEach((observer) => observer.disconnect());
    const inline = editing?.inline;
    editing = null;
    $("editor").append($("editForm"));
    $("editor").close();
    $("fields").replaceChildren();
    if(window.NoteWindows?.child)$("editForm").querySelectorAll(".standalone-note-body,.standalone-meeting-title").forEach(el=>el.remove());
    $("editError").textContent = "";
    if (inline) renderDetail();
  }
  function dependentLinkUpdates(k, record, fields) {
    if (
      k === "points" &&
      record &&
      cfg(k).fields?.NoteOrigine &&
      Object.hasOwn(fields, cfg(k).fields.NoteOrigine)
    ) {
      const changed = { ...record, ...fields },
        note = targets("points", changed, "NoteOrigine")[0];
      return (data.actions || [])
        .filter((a) => has("actions", a, "PointOrigine", record))
        .map((a) => {
          if (
            !cfg("actions").fields?.NoteOrigine ||
            col("actions", "NoteOrigine")?.isFormula
          )
            throw Error(
              "Le lien NoteOrigine des actions doit être mappé et modifiable.",
            );
          return [
            "UpdateRecord",
            cfg("actions").table,
            a.id,
            {
              [cfg("actions").fields.NoteOrigine]: encodeLink(
                "actions",
                "NoteOrigine",
                "notes",
                note,
              ),
            },
          ];
        });
    }
    const parentField =
      k === "tasks" ? "Chantier" : k === "streams" ? "Projet" : null;
    const column = parentField && cfg(k).fields?.[parentField];
    if (!record || !column || !Object.hasOwn(fields, column) || multiActionLinks()) return [];
    const changed = { ...record, ...fields },
      updates = [];
    for (const action of data.actions || []) {
      if (!linkedTo(k, record, "actions", action)) continue;
      const task = targets("actions", action, "Tache")[0];
      const currentStream = targets("actions", action, "Chantier")[0];
      const streams = task
        ? targets(
            "tasks",
            k === "tasks" && task.id === record.id ? changed : task,
            "Chantier",
          )
        : currentStream ? [currentStream] : [];
      let stream = streams.find(row => row.id === currentStream?.id) || streams[0];
      if (stream && k === "streams" && stream.id === record.id)
        stream = changed;
      const projects = stream ? targets("streams", stream, "Projet") : [];
      const currentProject = targets("actions", action, "Projet")[0];
      const project = projects.find(row => row.id === currentProject?.id) || projects[0];
      const delta = {};
      for (const [field, target, row] of [
        ["Chantier", "streams", stream],
        ["Projet", "projects", project],
      ]) {
        const colId = cfg("actions").fields?.[field];
        if (
          !colId ||
          col("actions", field)?.isFormula ||
          (field === "Chantier" && !task)
        )
          continue;
        const value = encodeLink("actions", field, target, row);
        if (JSON.stringify(action[colId]) !== JSON.stringify(value))
          delta[colId] = value;
      }
      if (Object.keys(delta).length)
        updates.push(["UpdateRecord", cfg("actions").table, action.id, delta]);
    }
    return updates;
  }
  function revealCreatedRecord(kind,id) {
    const record=(data[kind]||[]).find(row=>row.id===id);
    if(!record)return;
    view=['projects','streams','tasks'].includes(kind)?'projects':kind==='points'?'notes':kind;
    phoneDetail(false);
    render();
    const selector=`[data-kind="${kind}"][data-id="${id}"]`;
    let item=$("list").querySelector(selector);
    if(!item) {
      const reason=!nativeMatch(kind,record)?'le périmètre des filtres Grist et ses rattachements':inactive(kind,record)?'son état archivé ou transformé':'les filtres ou la recherche du widget';
      message(`« ${title(kind,record)} » a été enregistré dans « ${cfg(kind).table} », mais reste masqué par ${reason}. Les filtres n’ont pas été modifiés.`,true);
      return;
    }
    let ancestor=item.closest('.tree-children');
    while(ancestor) {
      const toggle=ancestor.parentElement.querySelector(':scope > .tree-row > [data-fold]');
      if(toggle){folded.delete(toggle.dataset.fold);searchFolded.delete(toggle.dataset.fold);ownerFolded.delete(toggle.dataset.fold);}
      ancestor=ancestor.parentElement.parentElement?.closest('.tree-children');
    }
    selectRecord(kind,id,null);
    item=$("list").querySelector(selector);
    item?.scrollIntoView({block:'nearest'});
    message(`« ${title(kind,record)} » a été enregistré dans « ${cfg(kind).table} ».`);
  }
  async function saveMeetingComposer(kind, record, fields) {
    const { state, general } = meetingComposer.snapshot();
    const contentColumn = cfg(kind).fields?.[kind === "actions" ? "Commentaire" : "Contenu"];
    if (["notes", "actions"].includes(kind) && contentColumn && Object.hasOwn(fields, contentColumn))
      fields = { ...fields, [contentColumn]: general };
    if (state.schema !== meetingMentionSchema(kind) || state.forwardSchema && state.forwardSchema !== meetingForwardSchema() ||
        state.futureSchema && state.futureSchema !== futureMeetingSchema() || state.todoSchema && state.todoSchema !== meetingTodoOptions()?.schema)
      throw Error("Le mapping des rattachements a changé. Le brouillon est conservé : copiez les textes avant de rouvrir.");
    const fresh = Object.fromEntries(await Promise.all(["notes", "points", "projects", "streams", "tasks", "actions"].map(async k => [
      k, cfg(k).table ? rows(await grist.docApi.fetchTable(mappedTableId(k))) : [],
    ])));
    const signature = JSON.stringify({ kind, recordId: record?.id ?? null, fields, state: { ...state, pending: null } });
    let plan = meetingComposer.pending;
    const valid = p => p && p.version === 1 && p.kind === kind && p.recordId === (record?.id ?? null) &&
      p.schema === state.schema && p.scope === noteDraftScope && typeof p.signature === "string" &&
      Array.isArray(p.actions) && p.actions.length > 0 && Array.isArray(p.expected) &&
      p.actions.every(a => Array.isArray(a) && ["AddRecord", "UpdateRecord"].includes(a[0]) &&
        [cfg(kind).table, cfg("points").table, cfg("actions").table].includes(a[1]) && Number.isInteger(a[2]) && a[2] > 0 &&
        a[3] && typeof a[3] === "object" && !Array.isArray(a[3]) && Object.keys(a[3]).every(name =>
          meta.some(m => m.table === a[1] && m.colId === name && !m.isFormula))) &&
      p.expected.every(e => [kind, "points", "actions"].includes(e.kind) && Number.isInteger(e.id) && e.before && typeof e.before === "object");
    if (plan) {
      if (!valid(plan)) throw Error("Le plan d’enregistrement récupéré n’est plus compatible. Aucune écriture n’a été effectuée.");
      const outcome = MeetingPointPlan.inspect(plan, fresh, table => ["notes", "points", "actions"].find(k => cfg(k).table === table));
      if (outcome === "committed") {
        if (plan.signature !== signature)
          throw Error("L’enregistrement précédent est déjà présent dans Grist, mais le formulaire a changé. Copiez vos nouveaux textes puis rouvrez l’élément ; aucune ligne supplémentaire n’a été créée.");
        return { retValues: [plan.primaryId] };
      }
      if (outcome === "conflict")
        throw Error("L’enregistrement précédent ne peut pas être confirmé : des données ont changé. Le brouillon est conservé ; vérifiez les données dans Grist avant de reprendre. Aucune ligne n’a été écrasée.");
      // No part of this atomic attempt is present. Rebuild with fresh targets,
      // codes and IDs rather than replaying links that may now be stale.
      plan = null;
    }
    if (!plan) {
      const instance = state.futureMeetings?.length && col("notes", "Instance");
      const instances = instance && /^Ref/.test(instance.type)
        ? new Set(rows(await grist.docApi.fetchTable(instance.type.split(":")[1])).map(row => row.id))
        : null;
      const ownerIds = state.todos?.some(todo => todo.owner)
        ? new Set(rows(await grist.docApi.fetchTable(cfg("team").table)).map(row => row.id)) : null;
      plan = { ...MeetingPointPlan.make({ kind, record, fields, state, fresh, cfg, col, inactive,
        actionRefFields: actionDirectFields, instances, ownerIds }),
        kind, recordId: record?.id ?? null, schema: state.schema, scope: noteDraftScope, signature };
      // Future sessions prepared with # receive the same independent participant defaults.
      if (state.futureMeetings?.length) {
        await instanceManager.refresh();
        for (const action of plan.actions) if (action[0] === "AddRecord" && action[1] === cfg("notes").table &&
          (kind !== "notes" || action[2] !== plan.primaryId)) {
          const defaults = instanceManager.defaultsFor(action[3][cfg("notes").fields.Instance]);
          for (const [field, value] of Object.entries(defaults)) {
            const column = field === "ParticipantsInternes" ? meetingGuestColumn() || col("notes",field) : col("notes",field);
            if (column && !column.isFormula && !Object.hasOwn(action[3],column.colId)) action[3][column.colId]=value;
          }
        }
      }
      meetingComposer.setPending(plan);
    }
    if (noteDrafts.flush() !== true)
      throw Error("L’enregistrement des éléments préparés nécessite un brouillon local pour permettre la reprise après une coupure. Le stockage de ce navigateur est indisponible : copiez vos textes avant de quitter.");
    return grist.docApi.applyUserActions(plan.actions);
  }
  async function saveForwardDestination(fields) {
    const table = mappedTableId("notes");
    const fresh = { notes: rows(await grist.docApi.fetchTable(table)) };
    const signature = JSON.stringify(fields);
    let plan = editing.forwardAttempt;
    if (plan) {
      const outcome = MeetingPointPlan.inspect(plan, fresh, () => "notes");
      if (outcome === "committed" && plan.signature === signature) return { retValues: [plan.primaryId] };
      if (outcome !== "retry") throw Error("Vérifiez si la réunion a déjà été créée dans Grist avant de réessayer.");
    }
    plan = MeetingPointPlan.make({ kind: "notes", record: null, fields, state: {blocks: []}, fresh, cfg, col, inactive });
    editing.forwardAttempt = { ...plan, signature };
    return grist.docApi.applyUserActions(plan.actions);
  }
  async function validateParentChange(kind, record, fields) {
    if (!hasParentList(kind)) return true;
    const field = hierarchyParentField[kind], column = cfg(kind).fields[field];
    if (!Object.hasOwn(fields, column)) return true;
    const before = parentIds(record?.[column]), next = parentIds(fields[column]);
    if (JSON.stringify(before) === JSON.stringify(next)) {
      if (record) delete fields[column];
      return true;
    }
    const parentKind = links[kind][field];
    if (next.length > 1 || !next.length && before.length) {
      $("confirmParentsTitle").textContent = next.length ? "Confirmer les rattachements multiples" : "Confirmer le retrait des rattachements";
      const parents = next.map(id => (data[parentKind] || []).find(row => row.id === id));
      $("confirmParentsPreview").innerHTML = next.length
        ? `<p>Le même élément apparaîtra sous chacun de ces parents.</p><ul>${parents.map((parent, i) =>
          `<li>${esc(parent ? title(parentKind, parent) : "Référence #" + next[i])}</li>`).join("")}</ul>`
        : "<p>Cet élément n’aura plus de parent après l’enregistrement.</p>";
      const dialog = $("confirmParentsDialog");
      dialog.returnValue = "";
      const confirmed = new Promise(resolve => dialog.addEventListener("close", () => resolve(dialog.returnValue === "confirm"), { once: true }));
      dialog.showModal();
      if (!await confirmed) return false;
      if (!hasParentList(kind) || cfg(kind).fields[field] !== column)
        throw Error("Le mapping du parent a changé. Rouvrez l’élément avant de l’enregistrer.");
    }
    const [current, parents] = await Promise.all([
      record && grist.docApi.fetchTable(mappedTableId(kind)),
      next.some(id => !before.includes(id)) && grist.docApi.fetchTable(mappedTableId(parentKind)),
    ]);
    if (record) {
      const row = rows(current).find(item => item.id === record.id);
      if (!row || inactive(kind, row) || JSON.stringify(parentIds(row[column])) !== JSON.stringify(before))
        throw Error("Les rattachements ont changé dans Grist. Rouvrez l’élément avant de les modifier.");
    }
    if (parents && next.some(id => !before.includes(id) && !rows(parents).some(row => row.id === id && !inactive(parentKind, row))))
      throw Error("Un parent sélectionné a disparu ou a été archivé. Vérifiez les rattachements.");
    return true;
  }
  async function save(e) {
    e.preventDefault();
    if (busy || !editionEnabled || moving) return;
    busy = true;
    if(window.NoteWindows?.child)$("detachedConnection").textContent="Enregistrement…";
    noteDrafts.lock(true);
    meetingComposer?.lock(true);
    $("save").disabled = true;
    let targetTable=cfg(editing?.k).table;
    try {
      const { k, r } = editing,
        fields = {};
      meetingComposer?.assertReady();
      await refreshMetadata();
      targetTable=mappedTableId(k);
      for (const f of fieldsFor(k)) {
        const el = $("editForm").elements.namedItem(f);
        if (!el) continue;
        const current = JSON.stringify(
          el.type === "checkbox"
            ? el.checked
            : el.multiple
              ? [...el.selectedOptions].map((o) => o.value)
              : el.value,
        );
        if (r && el.dataset.initialValue === current) continue;
        const m = col(k, f);
        if(!m)throw Error(`Le champ « ${fieldLabel(k,f)} » est mappé vers la colonne « ${cfg(k).fields[f]} », absente de « ${cfg(k).table} ». Corrigez ce champ dans Mapping.`);
        if (f === hierarchyParentField[k] && el.multiple !== hasParentList(k))
          throw Error("Le type du rattachement a changé. Rouvrez l’élément avant de l’enregistrer.");
        if(/^Ref(List)?:/.test(m.type||"")) {
          const targetTable=m.type.split(':')[1];
          if(!tables.some(t=>t.tableId===targetTable))throw Error(`La colonne « ${cfg(k).table}.${m.colId} » est de type ${m.type}, mais la table « ${targetTable} » est introuvable. Corrigez le type de référence dans Grist.`);
        }
        if (m?.isFormula) continue;
        // Let Grist evaluate its authenticated-user initial formula on new rows.
        // Sending an explicit empty value would suppress that native default.
        if (
          !r &&
          (f === "Responsable" || k === "notes" && f === "ParticipantsInternes") &&
          m?.formula &&
          (el.multiple
            ? ![...el.selectedOptions].some((o) => o.value)
            : !el.value.trim())
        )
          continue;
        let v = el.value;
        const target = links[k]?.[f];
        if (target) {
          if (k === "actions" && multiActionLinks() && /^Ref/.test(m.type) && m.type.split(":")[1] !== cfg(target).table)
            throw Error("Le rattachement « " + fieldLabel(k, f) + " » pointe vers une autre table.");
          const ids = isMultiLink(k, f)
            ? [...el.selectedOptions].map((o) => o.value).filter(Boolean)
            : v
              ? [v]
              : [];
          if (ids.includes("unresolved"))
            throw Error(
              "Vérifiez le rattachement " +
                f +
                " : le lien existant ne peut pas être résolu.",
            );
          const records = ids.map((id) =>
            (data[target] || []).find((x) => x.id === Number(id)),
          );
          const converted = records.map((row) => linkValue(target, row, k, f));
          v = /^RefList:/.test(m?.type || "")
            ? ["L", ...converted]
            : /^Ref:/.test(m?.type || "")
              ? converted[0] || 0
              : isMultiLink(k, f)
                ? converted.join(", ")
                : converted[0] || "";
        } else if (/^Ref(List)?:/.test(m?.type || ""))
          v = m.type.startsWith("RefList:")
            ? [
                "L",
                ...[...el.selectedOptions]
                  .map((o) => Number(o.value))
                  .filter(Boolean),
              ]
            : Number(v) || 0;
        else if (
          (f.startsWith("Date")) ||
          m?.type?.startsWith("Date")
        )
          v = v
            ? /^Date/.test(m?.type || "")
              ? Date.parse(v + "T00:00:00Z") / 1000
              : v
            : null;
        else if (m?.type === "Bool") v = el.checked;
        else if (m?.type === "ChoiceList")
          v = [
            "L",
            ...[...el.selectedOptions].map((o) => o.value).filter(Boolean),
          ];
        else if (f === "Avancement") {
          const number = progressNumber(v),
            maximum = progressBaseOne(k) ? 1 : 100;
          if (
            String(v).trim() &&
            (number === null || number < 0 || number > maximum)
          )
            throw Error(
              `L’avancement doit être un nombre entre 0 et ${maximum} (virgule ou point acceptés).`,
            );
          v = number;
        } else if (f === "Ordre" || /^(Numeric|Int)$/.test(m?.type || ""))
          v = v === "" ? null : Number(v);
        const guests = !r && k === "notes" && f === "ParticipantsInternes" ? meetingGuestColumn(m) : null;
        fields[guests?.colId || cfg(k).fields[f]] = v;
      }
      if (
        k === "points" &&
        !$("editForm").elements.namedItem("NoteOrigine")?.value
      )
        throw Error(
          "Choisissez la réunion ou note à laquelle appartient ce point (champ NoteOrigine à mapper).",
        );
      if (k === "actions") {
        const pointId = $("editForm").elements.namedItem("PointOrigine")?.value;
        const point = (data.points || []).find((x) => x.id === Number(pointId));
        if (point) {
          const note = targets("points", point, "NoteOrigine")[0];
          if (
            !note ||
            !cfg(k).fields?.NoteOrigine ||
            col(k, "NoteOrigine")?.isFormula
          )
            throw Error(
              "Mappez un champ NoteOrigine modifiable pour conserver la réunion d’origine de l’action.",
            );
          fields[cfg(k).fields.NoteOrigine] = encodeLink(
            k,
            "NoteOrigine",
            "notes",
            note,
          );
        }
      }
      // A precise target determines its ancestors, avoiding contradictory links.
      if (k === "actions" && !multiActionLinks())
        for (const [child, target, parent] of [
          ["Tache", "tasks", "Chantier"],
          ["Chantier", "streams", "Projet"],
        ]) {
          const childEl = $("editForm").elements.namedItem(child);
          if (childEl?.value && Number.isFinite(Number(childEl.value))) {
            const row = (data[target] || []).find(
                (x) => x.id === Number(childEl.value),
              ),
              ancestors = targets(target, row, parent);
            if (ancestors.length > 1) continue;
            const ancestor = ancestors[0];
            if (cfg(k).fields?.[parent] && !col(k, parent)?.isFormula)
              fields[cfg(k).fields[parent]] = ancestor
                ? linkValue(links[k][parent], ancestor, k, parent)
                : /^Ref:/.test(col(k, parent)?.type || "")
                  ? 0
                  : "";
            const parentEl = $("editForm").elements.namedItem(parent);
            if (parentEl) parentEl.value = ancestor ? String(ancestor.id) : "";
          }
        }
      if (r) {
        for (const key of Object.keys(fields)) {
          if (JSON.stringify(fields[key]) === JSON.stringify(r[key]))
            delete fields[key];
        }
      }
      if (!await validateParentChange(k, r, fields)) return;
      const composed = !!meetingComposer && (window.NoteWindows?.child || meetingComposer.needsTransaction() || meetingComposer.pending || editing.forwardedPointId && noteDraftScope);
      if (!composed && MeetingPointPlan.needsHierarchyCompletion(k, r, fields, col)) {
        const freshHierarchy = Object.fromEntries(await Promise.all(["projects", "streams", "tasks"].map(async kind => [
          kind, cfg(kind).table ? rows(await grist.docApi.fetchTable(mappedTableId(kind))) : [],
        ])));
        MeetingPointPlan.completeHierarchy(k, r, fields, { fresh: freshHierarchy, cfg, col, inactive });
      }
      const forwardColumn = k === "notes" && forwardedPointColumn();
      if (editing.forwardedPointId && (!forwardColumn || !values(fields[forwardColumn.colId]).includes(editing.forwardedPointId)))
        throw Error("Conservez le point source dans « Points reportés » ou annulez la création.");
      if (forwardColumn && Object.hasOwn(fields, forwardColumn.colId)) {
        const chosen = values(fields[forwardColumn.colId]);
        if (chosen.length) {
          const freshPoints = rows(await grist.docApi.fetchTable(mappedTableId("points")));
          if (chosen.some(id => !freshPoints.some(point => point.id === id && !inactive("points", point))))
            throw Error("Un point reporté a disparu ou a été archivé. Vérifiez les rattachements.");
          if (r && chosen.some(id => pointStartsInMeeting(freshPoints.find(row => row.id === id), r)))
            throw Error("Un point de cette réunion ne peut pas être reporté vers sa propre séance.");
        }
        if (r && !composed) {
          const fresh = rows(await grist.docApi.fetchTable(mappedTableId("notes"))).find(row => row.id === r.id);
          if (!fresh || JSON.stringify(values(fresh[forwardColumn.colId])) !== JSON.stringify(values(r[forwardColumn.colId])))
            throw Error("Les points reportés ont changé dans Grist. Rouvrez la réunion avant de les modifier.");
        }
      }
      const associationsToCheck = ["notes", "points", "actions"].includes(k)
        ? Object.keys(links[k]).filter(field => ["projects", "streams", "tasks"].includes(links[k][field]) && Object.hasOwn(fields, cfg(k).fields?.[field])) : [];
      if (!composed && r && (["notes", "points"].includes(k) || k === "actions" && (meetingComposer || associationsToCheck.length))) {
        const fresh = rows(await grist.docApi.fetchTable(targetTable)).find(row => row.id === r.id);
        if (!fresh) throw Error("Cet élément n’existe plus. Le brouillon local est conservé.");
        for (const field of associationsToCheck) {
          const column = cfg(k).fields[field];
          if (JSON.stringify(fresh[column] ?? "") !== JSON.stringify(r[column] ?? ""))
            throw Error("Les rattachements ont changé dans Grist. Rouvrez l’élément avant de les modifier.");
        }
        for (const field of ["Titre", "Nom", "Contenu", "Decision", "Commentaire"]) {
          const column = cfg(k).fields?.[field];
          if (column && Object.hasOwn(fields, column) && JSON.stringify(fresh[column] ?? "") !== JSON.stringify(r[column] ?? ""))
            throw Error("Le texte « " + fieldLabel(k, field) + " » a changé dans Grist. Le brouillon est conservé ; copiez-le puis rouvrez l’élément pour comparer les versions.");
        }
      }
      const result = composed ? await saveMeetingComposer(k, r, fields) : editing.forwardedPointId ? await saveForwardDestination(fields) : await grist.docApi.applyUserActions([
        [r ? "UpdateRecord" : "AddRecord", targetTable, r?.id ?? null, fields],
        ...dependentLinkUpdates(k, r, fields),
      ]);
      const detachedRecordId=window.NoteWindows?.child ? r?.id : null;
      noteDrafts.saved();
      const createdId=!r?(result?.retValues?.[0] ?? (Array.isArray(result)?result[0]:null)):null;
      await refreshNativeScope();
      busy = false;
      endEdit();
      await load();
      if(Number.isInteger(createdId)&&createdId>0)revealCreatedRecord(k,createdId);
      if(window.NoteWindows?.child) {
        const record=(data.notes||[]).find(row=>row.id===(createdId||detachedRecordId));
        if(!record)throw Error("La réunion enregistrée n’est plus accessible. Le brouillon local est conservé.");
        selection={k:"notes",id:record.id};openEditor("notes",record);mountDetachedNote();
        detachedDirty=false;detachedBaseline=noteFingerprint();await NoteWindows.checkpoint();
        $("detachedConnection").textContent="Enregistré dans Grist.";
      }
    } catch (err) {
      $("editError").textContent = `Enregistrement impossible dans « ${targetTable || "destination non définie"} » : ` + err.message;
      if(window.NoteWindows?.child && $("detachedConnection"))$("detachedConnection").textContent="Enregistrement non confirmé. Le brouillon local est conservé.";
    } finally {
      meetingComposer?.lock(false);
      noteDrafts.lock(false);
      busy = false;
      $("save").disabled = false;
    }
  }
  function reconcileMappingTables(config, previous = []) {
    for(const c of Object.values(config)) {
      if(!c.table) { delete c.tableRef; continue; }
      if(!c.tableRef) {
        const known=previous.find(t=>t.tableId===c.table)||tables.find(t=>t.tableId===c.table);
        if(known)c.tableRef=known.id;
      }
      const current=tables.find(t=>Number(t.id)===Number(c.tableRef));
      if(current)c.table=current.tableId;
    }
  }
  function reconcileMappingColumns(config, previous=[]) {
    for(const c of Object.values(config)) {
      c.columnRefs ||= {};
      for(const [field,name] of Object.entries(c.fields||{})) {
        if(!name){delete c.columnRefs[field];continue;}
        if(!c.columnRefs[field]) {
          const known=previous.find(m=>m.table===c.table && m.colId===name)||meta.find(m=>m.table===c.table && m.colId===name);
          if(known)c.columnRefs[field]=known.id;
        }
        const current=meta.find(m=>m.table===c.table && Number(m.id)===Number(c.columnRefs[field]));
        if(current)c.fields[field]=current.colId;
      }
    }
  }
  async function refreshMetadata() {
    const [ts, cs] = await Promise.all([
      grist.docApi.fetchTable("_grist_Tables"),
      grist.docApi.fetchTable("_grist_Tables_column"),
    ]);
    const previous=tables, previousColumns=meta;
    tables = rows(ts).filter((t) => !t.tableId.startsWith("_grist_"));
    if(loaded)reconcileMappingTables(mapping,previous);
    const ids = new Map(tables.map((t) => [t.id, t.tableId]));
    meta = rows(cs)
      .map((c) => ({ ...c, table: ids.get(c.parentId) }))
      .filter((c) => c.table);
    if(loaded)reconcileMappingColumns(mapping,previousColumns);
  }
  async function init() {
    try {
      if (demo) {
        const response = await fetch("demo.json");
        if (!response.ok) throw Error("Données de démonstration indisponibles");
        const fixture = await response.json();
        tables = fixture.tables;
        meta = fixture.meta;
        mapping = detect({});
        data = fixture.data;
        filterOptions();
        render();
        message("Démonstration : données fictives, édition désactivée.");
        return;
      }
      if (!window.grist)
        throw Error(
          "Ouvrez cette page dans un widget Grist avec accès complet, ou ajoutez ?demo=1 pour la démonstration.",
        );
      grist.ready({ requiredAccess: "full" });
      await refreshMappingAccess();
      grist.onOptions(async (opts) => {
        const sorting = HierarchySort.normalize(opts?.[HierarchySort.key]);
        if (JSON.stringify(sorting) !== JSON.stringify(hierarchySort)) {
          hierarchySort = sorting;
          if (loaded && !editing) {
            const positions = ["list", "detail"].map((id) => $(id).scrollTop);
            render();
            ["list", "detail"].forEach(
              (id, i) => ($(id).scrollTop = positions[i]),
            );
          }
        }
        const width = opts?.[layoutKey]?.leftFraction;
        if (typeof width === "number" && Number.isFinite(width)) {
          preferredSplit = Math.max(0.05, Math.min(0.95, width));
          paintSplit();
        }
        if(!mappingSaving && receiveMapping(opts?.[optionKey]) && loaded)await load();
        if (receiveFilters(opts?.[advancedOptionKey]) && Object.keys(data).length) {
          filterOptions();
          render();
        }
      });
      // onOptions can arrive after initialization; read the saved mapping before
      // deciding whether automatic detection is appropriate.
      const optionsRevision=mappingOptionsRevision;
      try {
        const stored=await grist.getOption(optionKey);
        if(optionsRevision===mappingOptionsRevision)receiveMapping(stored);
      }catch(error){if(!mappingWasSaved)throw error;}
      const filterRevision=advancedRevision;
      try {
        const storedFilters=await grist.getOption(advancedOptionKey);
        if(filterRevision===advancedRevision)receiveFilters(storedFilters);
      }catch(error){console.warn('Lecture des filtres enregistrés indisponible',error);}
      try {
        const docId = await grist.docApi.getDocName();
        personalDocumentId = typeof docId === "string" ? docId : "";
        const host = document.referrer ? new URL(document.referrer).origin : "";
        noteDraftScope = typeof docId === "string" && docId ? JSON.stringify([host, docId]) : null;
      } catch { noteDraftScope = null; }
      if(window.NoteWindows?.child) noteDraftScope=(await NoteWindows.session()).scope;
      readWorkspaceLocation();
      const requestedView = new URLSearchParams(location.hash.slice(1)).get("view");
      if (requestedView === "personal") {
        showPersonal(true);
        history.replaceState(history.state, "", location.pathname + location.search);
      }
      if (["projects", "notes", "actions"].includes(requestedView)) {
        if (pendingWorkspaceLocation && requestedView !== view)
          pendingWorkspaceLocation = { ...pendingWorkspaceLocation, selection: null, scroll: null, phoneDetail: false };
        setTrackingView(requestedView);
        history.replaceState(history.state, "", location.pathname + location.search);
      }
      readInstallation();
      await refreshMetadata();
      mapping = mappingWasSaved ? mapping : detect(mapping);
      const beforeTableRefs=JSON.stringify(mapping);
      if (mappingWasSaved && !mapping.team) {
        const detectedTeam = detect({}).team;
        if (detectedTeam.table && !Object.values(mapping).some(entry => entry.table === detectedTeam.table))
          mapping.team = detectedTeam;
      }
      if (mapping.team?.table && mapping.notes?.table && !Object.hasOwn(mapping.notes.fields || {}, "Responsable")) {
        const detectedOwner = detect({ notes: mapping.notes }).notes.fields.Responsable;
        if (detectedOwner) mapping.notes.fields = { ...mapping.notes.fields, Responsable: detectedOwner };
      }
      reconcileMappingTables(mapping);
      reconcileMappingColumns(mapping);
      if (mappingWasSaved && mapping.notes?.table) {
        const detected = detect({ notes: mapping.notes }).notes;
        for (const field of ["ParticipantsInternes", "ParticipantsExternes"]) {
          if (!Object.hasOwn(mapping.notes.fields, field) && detected.fields[field])
            mapping.notes.fields[field] = detected.fields[field];
        }
      }
      const actionConfig = mapping.actions;
      if (mappingWasSaved && actionConfig?.table && !Object.hasOwn(actionConfig.fields || {}, "DateDebut")) {
        const start = detect({ actions: actionConfig }).actions.fields.DateDebut;
        const column = meta.find(entry => entry.table === actionConfig.table && entry.colId === start);
        if (column?.type === "Date" && !Object.values(actionConfig.fields || {}).includes(start))
          actionConfig.fields = { ...actionConfig.fields, DateDebut: start };
      }
      reconcileMeetingParticipants(mapping);
      if(mappingWasSaved && beforeTableRefs!==JSON.stringify(mapping)) {
        mappingSaving=true;
        try { mapping=await persistMapping(mapping); }
        finally {mappingSaving=false;}
      }
      draft = structuredClone(mapping);
      loaded = true;
      mappingUI();
      grist.onRecords(async (records) => {
        if (selectedViewFetcher()) await refreshNativeScope();
        else {
          const stamp = ++nativeRevision;
          try {
            const table = await grist.selectedTable.getTableId();
            if (stamp === nativeRevision)
              acceptNativeScope(table, records || []);
          } catch {
            if (stamp === nativeRevision) {
              nativePending = nativeIds === null;
              nativeWarning = nativePending
                ? "Filtres Grist en attente de connexion."
                : "Connexion Grist interrompue : dernier filtre conservé.";
            }
          }
        }
        await load();
        if(embeddedPlanningRecords)await embeddedPlanningRecords();
      });
      await refreshNativeScope();

      await load();
      if(window.NoteWindows?.child) {
        if(!await waitForLatestDataLoad())throw Error("Les données de la réunion n’ont pas pu être chargées. Le formulaire d’origine et son brouillon sont conservés.");
        await startDetachedNote();
      }
      if (
        Object.keys(schemas)
          .filter((k) => k !== "points")
          .some((k) => !cfg(k).table) &&
        !mappingWasSaved && mappingAllowed
      )
        $("mapping").hidden = false;
    } catch (e) {
      message(e.message, true);
    }
  }
  function setPhoneFiltersOpen(open) {
    document.body.classList.toggle("phone-filters-open", open);
    $("phoneFilters").setAttribute("aria-expanded", String(open));
    scheduleWorkspaceLocationSave();
  }
  $("phoneFilters").onclick = () => {
    setPhoneFiltersOpen(!document.body.classList.contains("phone-filters-open"));
  };
  $("phoneBack").onclick = () => {
    if (editing || moving) {
      message(
        "Enregistrez ou annulez la modification avant de revenir à la liste.",
      );
      return;
    }
    if (previousLocations.at(-1)?.personal) travel("back");
    else phoneDetail(false);
  };
  const updatePhoneMode = () => {
    const next = isPhone();
    if (next === phoneMode) return;
    phoneMode = next;
    if (phoneMode && $("projectTimeline").open) $("projectTimeline").close();
    document.body.classList.toggle("phone-mode", phoneMode);
    placePhoneControls();
    document.body.classList.remove("phone-detail", "phone-filters-open");
    $("phoneFilters").setAttribute("aria-expanded", "false");
    if (!editing) {
      if (phoneMode) setTrackingView("actions");
      else if (view === "streams") setTrackingView("projects");
      filterOptions();
      render();
    } else syncEdition();
  };
  window.addEventListener("resize", updatePhoneMode);
  phonePointer.addEventListener("change", updatePhoneMode);
  document.querySelectorAll("[data-view]").forEach(
    (b) =>
      (b.onclick = async () => {
        if (editing) {
          message(
            "Enregistrez ou annulez les modifications avant de changer de vue.",
          );
          return;
        }
        $("phoneNav").open = false;
        const wasPersonal = personalActive;
        if (!wasPersonal && view === b.dataset.view) {
          if(!demo){await refreshNativeScope();await load();}
          return;
        }
        rememberLocation();
        showPersonal(false);
        setTrackingView(b.dataset.view);
        phoneDetail(false);
        selection = null;
        filterOptions();
        render();
        if(!demo){await refreshNativeScope();await load();}
      }),
  );
  for (const id of [
    "projectFilter",
    "ownerFilter",
    "statusFilter",
    "unlinked",
    "overdue",
    "showArchived",
    "showClosed",
  ])
    $(id).onchange = () => {
      if (Object.hasOwn(quickSelections, id)) {
        if ($(id).value !== "__multiple__")
          quickSelections[id] = $(id).value ? [$(id).value] : [];
      }
      filterOptions();
      render();
      persistFilters(true);
    };
  $("search").oninput = () => {
    render({ searchOnly: true });
    persistFilters();
  };
  $("advancedKind").onchange = () => {
    advancedSelected=[];$("advancedValue").value='';closeAdvancedChoices();
    advancedUI(true);render();persistFilters(true);
  };
  $("advancedField").onchange = () => {
    advancedSelected=[];$("advancedValue").value='';closeAdvancedChoices();render();persistFilters(true);
  };
  $("advancedChoices").onchange = event => {
    if(!event.target.matches('[data-advanced-choice]'))return;
    const value=event.target.value;
    advancedSelected=[...$("advancedChoices").querySelectorAll('input:checked')].map(input=>input.value);
    render();persistFilters(true);
    [...$("advancedChoices").querySelectorAll('input')].find(input=>input.value===value)?.focus({preventScroll:true});
  };
  $("advancedChoices").onclick = event=>{
    if(event.target.closest('[data-clear-advanced-choices]')){advancedSelected=[];render();persistFilters(true);}
  };
  $("advancedValue").closest('.advanced-picker').addEventListener('focusout',event=>{
    if(event.relatedTarget&&!event.currentTarget.contains(event.relatedTarget))closeAdvancedChoices();
  });
  $("advancedValue").onfocus=openAdvancedChoices;
  $("advancedValue").onclick=openAdvancedChoices;
  $("advancedValue").oninput=()=>{render();openAdvancedChoices();persistFilters();};
  $("advancedJoin").onchange=()=>{advancedJoin=$("advancedJoin").value==='or'?'or':'and';render();persistFilters(true);};
  const advancedKeys=event=>{
    if(event.key==='Escape') {
      event.preventDefault();closeAdvancedChoices();advancedClosing=true;$("advancedValue").focus({preventScroll:true});advancedClosing=false;
    } else if(['ArrowDown','ArrowUp','Enter'].includes(event.key)) {
      const fromInput=event.target===$("advancedValue");
      if(fromInput)openAdvancedChoices();
      const options=[...$("advancedChoices").querySelectorAll('label:not([hidden]) input')];
      event.preventDefault();
      if(event.key==='Enter'){if(fromInput){if(options.length)options[0].click();else $("advancedAdd").click();}else if(event.target.matches('[data-advanced-choice]'))event.target.click();}
      else {const index=options.indexOf(document.activeElement),next=index<0?(event.key==='ArrowDown'?0:options.length-1):(index+(event.key==='ArrowDown'?1:-1)+options.length)%options.length;options[next]?.focus();}
    }
  };
  $("advancedValue").onkeydown=advancedKeys;$("advancedChoices").onkeydown=advancedKeys;
  $("advancedFilters").addEventListener('toggle',()=>{if(!$("advancedFilters").open)closeAdvancedChoices();});
  document.addEventListener('pointerdown',event=>{if(!event.target.closest('.advanced-picker'))closeAdvancedChoices();});
  window.addEventListener('resize',positionAdvancedChoices);
  window.visualViewport?.addEventListener('resize',positionAdvancedChoices);
  document.addEventListener('scroll',positionAdvancedChoices,true);
  $("advancedAdd").onclick = () => {
    if(!$("advancedField").value||(!$("advancedValue").value.trim()&&!advancedSelected.length))return;
    advancedRules.push(draftAdvancedRule());advancedSelected=[];$("advancedValue").value='';closeAdvancedChoices();render();persistFilters(true);
  };
  $("advancedChips").onclick = event => {
    const button=event.target.closest('[data-remove-filter]');
    if(button){advancedRules.splice(Number(button.dataset.removeFilter),1);render();persistFilters(true);}
  };
  function clearAdvancedFilters() {
    $("advancedValue").value = "";
    advancedRules = [];
    advancedSelected = [];
    advancedDraftRestore = null;
    closeAdvancedChoices();
  }
  $("advancedClear").onclick = () => {
    clearAdvancedFilters();
    render();
    persistFilters(true);
  };
  $("resetFilters").onclick = () => {
    for (const id of Object.keys(quickSelections)) quickSelections[id] = [];
    $("search").value = "";
    for (const id of activeFilterFlags()) $(id).checked = false;
    clearAdvancedFilters();
    advancedJoin = "and";
    filterOptions();
    render();
    persistFilters(true);
  };
  let popupProjectId = null,
    popupScroll = null;
  let embeddedPlanningRecords=null;
  window.workspaceTimelineBridge = () => {
    const options=Promise.all(["directMapping","uiState"].map(key=>grist.getOption(key))).then(([directMapping,uiState])=>({
      directMapping,uiState,[optionKey]:structuredClone(mapping),[HierarchySort.key]:hierarchySort,
    }));
    const frame=$("embeddedPlanning");
    const sendRecords=async cb=>{
      const fetcher=selectedViewFetcher();
      let records=[],fetched=false;
      if(fetcher)try{records=rows(await fetcher({format:"columns",keepEncoded:true,expandRefs:false}));fetched=true;}catch{/* Keep the last Grist scope if its refresh is temporarily unavailable. */}
      if(!fetched && nativeTable && nativeIds!==null)records=tableRows(nativeTable).filter(row=>nativeIds.has(Number(row.id)));
      if($("embeddedPlanning")===frame)await cb(records);
    };
    return {ready(){},onOptions:cb=>{options.then(cb);},onRecords:cb=>{
        embeddedPlanningRecords=()=>sendRecords(cb);options.then(()=>sendRecords(cb));
      },
      selectedTable:{getTableId:()=>grist.selectedTable.getTableId()},
      setOption:async(key,value)=>{await setWidgetOption(key,value);},
      docApi:{fetchTable:table=>grist.docApi.fetchTable(table),applyUserActions:async actions=>{
        const result=await grist.docApi.applyUserActions(actions);if(!editing)await load();return result;
      }},
    };
  };
  window.returnWorkspaceFromPlanning = hash => {
    embeddedPlanningRecords=null;$("embeddedPlanning")?.remove();document.body.classList.remove("embedded-planning");
    const requested=new URLSearchParams(hash.replace(/^#/,"")).get("view") || "projects";
    if(requested==="personal")$("personalViewButton").click();
    else document.querySelector('nav [data-view="'+(["projects","notes","actions"].includes(requested)?requested:"projects")+'"]').click();
  };
  window.projectTimelineBridge = () => {
    const kinds = ["projects", "streams", "tasks", "actions"];
    const included = (kind, row) => linkedProjects(kind, row).some(project => project.id === popupProjectId);
    const config = { levels: {} };
    for (const [index, kind] of kinds.entries()) {
      const c = cfg(kind);
      config.levels[index + 1] = {
        tableId: c.table || "",
        label: c.label || defaultKindNames[kind],
        nameCol: c.fields?.Titre || "",
        parentCol: "__popupParent",
        startCol: c.fields?.DateDebut || "",
        endCol: c.fields?.DateFin || "",
        statusCol: c.fields?.Statut || "",
        responsibleCol: c.fields?.Responsable || "",
        progressCol: c.fields?.Avancement || "",
        orderCol: sortColumn(kind, "Ordre") || "",
        priorityCol: sortColumn(kind, "Priorite") || "",
        progressBaseOne: progressBaseOne(kind),
        archivedCol: c.fields?.Transforme || "",
        manualArchivedCol: c.fields?.Archive || "",
      };
    }
    let popupEditing = false;
    return {
      setPopupEditing(enabled) {
        popupEditing = enabled === true;
      },
      ready() {},
      onOptions(cb) {
        cb({
          directMapping: config,
          [HierarchySort.key]: hierarchySort,
          uiState: {
            allowEditing: false,
            tableAllowEditing: false,
            viewMode: "timeline",
          },
        });
      },
      onRecords(cb) {
        cb([]);
      },
      selectedTable: { getTableId: async () => null },
      setOption: async (key, value) => {
        if (key === HierarchySort.key) {
          hierarchySort = HierarchySort.normalize(value);
          await setWidgetOption(key, hierarchySort);
          render();
        }
        if (key === "uiState")
          popupEditing =
            value?.allowEditing === true || value?.tableAllowEditing === true;
      },
      docApi: {
        fetchTable: async (table) => {
          const kind = kinds.find((k) => cfg(k).table === table);
          const source = await grist.docApi.fetchTable(table);
          if (!kind) return source;
          return rows(source)
            .filter((row) => included(kind, row))
            .map((row) => {
              let parents = [], level;
              if (kind === "streams") {
                parents = targets(kind, row, "Projet").filter(project => project.id === popupProjectId);
                level = 1;
              }
              if (kind === "tasks") {
                parents = targets(kind, row, "Chantier").filter(stream => included("streams", stream));
                level = 2;
              }
              if (kind === "actions") {
                const tasks = targets(kind, row, "Tache").filter(task => included("tasks", task)),
                  streams = targets(kind, row, "Chantier").filter(stream => included("streams", stream));
                level = tasks.length ? 3 : streams.length ? 2 : 1;
                parents = tasks.length ? tasks : streams.length ? streams : linkedProjects(kind, row).filter(project => project.id === popupProjectId);
              }
              return {
                ...row,
                __popupParent: parents.length > 1 ? ["L", ...parents.map(parent => parent.id)] : parents[0]?.id || 0,
                __popupParentLevel: level,
              };
            });
        },
        applyUserActions: async (actions) => {
          if (!popupEditing)
            throw Error(
              "Activez l’édition dans la fenêtre timeline pour modifier.",
            );
          for (const [op, table, id, fields] of actions) {
            const kind = kinds.find((k) => cfg(k).table === table),
              row = (data[kind] || []).find((r) => r.id === id);
            const allowed = [
              "Titre",
              "DateDebut",
              "DateFin",
              "Statut",
              "Responsable",
              "Avancement",
            ]
              .map((f) => cfg(kind).fields?.[f])
              .filter(Boolean);
            if (
              op !== "UpdateRecord" ||
              !row ||
              !included(kind, row) ||
              Object.keys(fields).some(
                (f) =>
                  !allowed.includes(f) ||
                  meta.find((m) => m.table === table && m.colId === f)
                    ?.isFormula,
              )
            )
              throw Error("Modification non autorisée dans cette timeline.");
          }
          await grist.docApi.applyUserActions(actions);
          await load();
        },
      },
    };
  };
  $("timelineClose").onclick = () => $("projectTimeline").close();
  $("projectTimeline").addEventListener("close", () => {
    if(document.fullscreenElement===$("projectTimeline")) {
      screen.orientation?.unlock?.();
      document.exitFullscreen().catch(()=>{});
    }
    $("timelineFrame").src = "about:blank";
    popupProjectId = null;
    if (popupScroll)
      for (const id of ["list", "detail"]) {
        $(id).scrollTop = popupScroll[id];
      }
    popupScroll = null;
  });
  document.querySelector("main").addEventListener(
    "click",
    async (e) => {
      if (!e.target.closest("[data-project-timeline]")) return;
      e.preventDefault();
      e.stopPropagation();
      if (phoneMode) return;
      if (editing || moving) {
        message(
          "Terminez la modification en cours avant d’ouvrir la timeline.",
        );
        return;
      }
      if (demo) {
        message(
          "La timeline est disponible lorsque le widget est connecté à Grist.",
        );
        return;
      }
      const row = (data[selection?.k] || []).find(
          (r) => r.id === selection?.id,
        ),
        project = row && projectOf(selection.k, row);
      if (!project) {
        message("Aucun projet associé à cet élément.", true);
        return;
      }
      popupScroll = Object.fromEntries(
        ["list", "detail"].map((id) => [id, $(id).scrollTop]),
      );
      popupProjectId = project.id;
      $("timelineTitle").textContent =
        "Timeline — " + title("projects", project);
      $("timelineFrame").src =
        "timeline.html?projectPopup=1&v=20261207-shared-table";
      $("projectTimeline").showModal();
    },
    true,
  );
  document.querySelector('a[href="timeline.html"]').onclick = (e) => {
    if (phoneMode) {
      e.preventDefault();
      return;
    }
    if (demo) {
      e.preventDefault();
      message(
        "La timeline est disponible dans Grist après enregistrement du mapping.",
      );
    } else if (
      ["streams", "tasks"].some(
        (k) =>
          cfg(k).table &&
          !/^Ref(List)?:/.test(
            col(k, k === "streams" ? "Projet" : "Chantier")?.type || "",
          ),
      )
    ) {
      e.preventDefault();
      message(
        "Pour utiliser la timeline, convertissez les liens Projet et Chantier en références Grist, puis enregistrez le mapping.",
        true,
      );
    }
    if(!e.defaultPrevented && NoteWindows.active()) {
      e.preventDefault();
      let frame=$("embeddedPlanning");
      if(!frame){frame=document.createElement("iframe");frame.id="embeddedPlanning";frame.title="Table et timeline";frame.allowFullscreen=true;
        frame.src="timeline.html?workspaceEmbed=1";document.body.append(frame);}
      document.body.classList.add("embedded-planning");
    }
  };
  document.querySelector("main").onclick = (e) => {
    const forward = e.target.closest("[data-forward-point]");
    if (forward) { openPointForward(Number(forward.dataset.forwardPoint)); return; }
    if (
      (editing || moving) &&
      e.target.closest(
        "[data-kind], [data-new], [data-edit], [data-fold], [data-fold-all], [data-move-kind], [data-quick-field], [data-convert], [data-removal], [data-history]",
      )
    ) {
      message(
        "Enregistrez ou annulez les modifications avant de changer d’élément.",
      );
      return;
    }
    const history = e.target.closest("[data-history]");
    if (history) {
      travel(history.dataset.history);
      return;
    }
    const fold = e.target.closest("[data-fold]");
    if (fold) {
      const state = foldState(fold.dataset.fold);
      state.has(fold.dataset.fold)
        ? state.delete(fold.dataset.fold)
        : state.add(fold.dataset.fold);
      const wrapper = fold.closest(".tree-node");
      const kids = wrapper.querySelector(":scope > .tree-children");
      const open = !state.has(fold.dataset.fold);
      kids.hidden = !open;
      fold.setAttribute("aria-expanded", String(open));
      fold.setAttribute(
        "aria-label",
        (open ? "Plier " : "Déplier ") +
          title(
            wrapper.dataset.treeKind,
            (data[wrapper.dataset.treeKind] || []).find(
              (r) => r.id === Number(wrapper.dataset.treeId),
            ),
          ),
      );
      fold.textContent = open ? "▾" : "▸";
      scheduleWorkspaceLocationSave();
      return;
    }
    const all = e.target.closest("[data-fold-all]");
    if (all) {
      $("list")
        .querySelectorAll("[data-fold]")
        .forEach((b) =>
          all.dataset.foldAll === "close"
            ? foldState(b.dataset.fold).add(b.dataset.fold)
            : foldState(b.dataset.fold).delete(b.dataset.fold),
        );
      render();
      return;
    }
    const quick = e.target.closest("[data-quick-field]");
    if (quick) {
      openQuickUpdate(quick.dataset.quickKind, Number(quick.dataset.quickId), quick.dataset.quickField);
      return;
    }
    const removalButton = e.target.closest("[data-removal]");
    if (removalButton) {
      const d = removalButton.dataset;
      openRemoval(d.removalKind || selection.k, d.removalId ? Number(d.removalId) : selection.id,
        d.removal, d.parentKind ? { k: d.parentKind, id: Number(d.parentId) } : null);
      return;
    }
    const convert = e.target.closest("[data-convert]");
    if (convert) {
      openConversion(
        convert.dataset.convert,
        Number(convert.dataset.convertId),
      );
      return;
    }
    const move = e.target.closest("[data-move-kind]");
    if (move) {
      openMove(move.dataset.moveKind, Number(move.dataset.moveId));
      return;
    }
    const row = e.target.closest("[data-kind]"),
      add = e.target.closest("[data-new]");
    if (row) {
      selectRecord(row.dataset.kind, Number(row.dataset.id), row);
    } else if (add) openEditor(add.dataset.new);
    else if (e.target.closest("[data-edit]")) {
      const record = (data[selection?.k] || []).find(
        (r) => Number(r.id) === Number(selection?.id),
      );
      if (!record) {
        message(
          "La ligne n’est plus disponible. Actualisez les données avant de modifier.",
          true,
        );
        return;
      }
      openEditor(selection.k, record);
    }
  };
  $("editionButton").onclick = () => {
    if (editing || moving) {
      message(
        "Enregistrez ou annulez l’opération en cours avant de quitter le mode Édition.",
      );
      return;
    }
    editionEnabled = !editionEnabled;
    render();
    message(
      editionEnabled
        ? "Édition activée : glissez un sous-élément sur son nouveau parent ou utilisez le bouton Déplacer."
        : "Lecture seule : vous pouvez plier et déplier les éléments.",
    );
  };
  $("mappingButton").onclick = async () => {
    if (editing || moving) {
      message("Terminez l’opération en cours avant de modifier le mapping.");
      return;
    }
    if (!$("mapping").hidden) {
      $("mapping").hidden = true;
      return;
    }
    try {
      if (!await refreshMappingAccess()) return;
      await refreshMetadata();
      draft = structuredClone(mapping);
      instanceManager.resetMapping();
      mappingUI();
      $("mapping").hidden = false;
    } catch (err) {
      message("Impossible d’actualiser les colonnes : " + err.message, true);
    }
  };
  $("refresh").onclick = async () => {
    if (demo) return init();
    await refreshNativeScope();
    await load();
  };
  $("cancel").onclick = () => {if(window.NoteWindows?.child){noteDrafts.flush();window.close();}else endEdit();};
  $("editor").addEventListener("cancel", (event) => {
    event.preventDefault();
    endEdit();
  });
  $("editForm").onchange = (e) => {
    if (editing?.k === "actions" && e.target.name === "PointOrigine") {
      const point = (data.points || []).find(
          (x) => x.id === Number(e.target.value),
        ),
        note = point && targets("points", point, "NoteOrigine")[0];
      const field = $("editForm").elements.namedItem("NoteOrigine");
      if (note && field) field.value = String(note.id);
    }
    if (editing?.k === "actions" && e.target.name === "NoteOrigine") {
      const field = $("editForm").elements.namedItem("PointOrigine"),
        point = (data.points || []).find((x) => x.id === Number(field?.value));
      if (
        point &&
        !has("points", point, "NoteOrigine", { id: Number(e.target.value) })
      )
        field.value = "";
    }

    if (
      [
        "Projet",
        "Projets",
        "Chantier",
        "Chantiers",
        "Tache",
        "Taches",
      ].includes(e.target.name)
    )
      syncHierarchy(e.target.name);
  };
  $("editForm").onsubmit = save;
  if (!CSS.supports("field-sizing", "content")) {
    const form = $("editForm");
    const fit = (area) => {
      if (!area.getClientRects().length) return;
      area.style.height = "0";
      area.style.height = area.scrollHeight + area.offsetHeight - area.clientHeight + "px";
    };
    const fitForm = () => form.querySelectorAll("textarea").forEach(fit);
    form.addEventListener("input", (event) => {
      if (event.target.matches("textarea")) fit(event.target);
    });
    // Draft recovery and the meeting composer can add or restore fields without typing.
    new MutationObserver(fitForm).observe(form, { childList: true, subtree: true });
    let width;
    new ResizeObserver(([entry]) => {
      if (width === entry.contentRect.width) return;
      width = entry.contentRect.width;
      fitForm();
    }).observe(form);
  }
  const mappingResize = $("mappingResize");
  function resizeMapping(height) {
    $("mapping").style.setProperty("--mapping-height", height + "px");
  }
  new ResizeObserver(([entry]) => {
    if (!entry.contentRect.height) return;
    const style = getComputedStyle(entry.target);
    mappingResize.setAttribute("aria-valuemin", Math.round(parseFloat(style.minHeight)));
    mappingResize.setAttribute("aria-valuemax", Math.round(parseFloat(style.maxHeight)));
    mappingResize.setAttribute("aria-valuenow", Math.round(entry.target.offsetHeight));
  }).observe($("mapping"));
  let mappingDrag = null;
  mappingResize.onpointerdown = (event) => {
    if (event.button !== 0 || mappingDrag) return;
    event.preventDefault();
    mappingResize.focus({ preventScroll: true });
    mappingResize.setPointerCapture(event.pointerId);
    mappingDrag = {
      id: event.pointerId,
      y: event.clientY,
      height: $("mapping").offsetHeight,
    };
  };
  mappingResize.onpointermove = (event) => {
    if (mappingDrag?.id === event.pointerId)
      resizeMapping(mappingDrag.height + event.clientY - mappingDrag.y);
  };
  mappingResize.onlostpointercapture = () => { mappingDrag = null; };
  mappingResize.onkeydown = (event) => {
    if (!["ArrowUp", "ArrowDown"].includes(event.key)) return;
    event.preventDefault();
    resizeMapping($("mapping").offsetHeight + (event.key === "ArrowUp" ? -24 : 24));
  };
  $("mapping").onchange = (e) => {
    if (!mappingAllowed) return;
    if (e.target.dataset.progressBase) {
      const k = e.target.dataset.progressBase;
      draft[k] ||= { fields: {} };
      draft[k].progressBaseOne = e.target.checked;
      return;
    }
    if (e.target.dataset.extraLabel) {
      const extra = draft[e.target.dataset.extraKind]?.extraFields?.find(
        (x) => x.id === e.target.dataset.extraLabel,
      );
      if (extra) extra.label = e.target.value.trim();
      return;
    }
    if (e.target.dataset.kindLabel) {
      const k = e.target.dataset.kindLabel;
      draft[k] ||= { fields: {} };
      draft[k].label = e.target.value.trim();
      return;
    }
    if (e.target.dataset.labelKind) {
      const k = e.target.dataset.labelKind;
      draft[k] ||= { fields: {} };
      draft[k].fieldLabels ||= {};
      draft[k].fieldLabels[e.target.dataset.labelField] = e.target.value.trim();
      return;
    }
    const { map: k, field: f } = e.target.dataset;
    if (!k) return;
    draft[k] ||= { fields: {} };
    if (f === "table") {
      draft[k] = { ...draft[k], table: e.target.value, fields: {} };
      delete draft[k].tableRef;
      delete draft[k].columnRefs;
      draft = { ...draft, [k]: detect({ [k]: draft[k] })[k] };
      mappingUI();
    } else {
      draft[k].fields[f] = e.target.value;
      if(draft[k].columnRefs)delete draft[k].columnRefs[f];
      if(k === "notes" && f === "Instance") {
        $("mappingContent").querySelector("[data-instance-mapping]")?.remove();
        instanceManager.renderMapping($("mappingContent").querySelector(".grid"),
          meta.find(c=>c.table===draft.notes?.table && c.colId===draft.notes?.fields?.Instance), draft.team?.table);
      }
    }
  };
  async function saveTrackingMapping(saved) {
    const committed=await persistMapping(saved);
    mappingWasSaved = true;
    mapping = structuredClone(committed);
    draft = structuredClone(committed);
    applyLabels();
    const old = (await grist.getOption("directMapping")) || {};
    old.levels ||= {};
    for (const [i, k] of ["projects", "streams", "tasks"].entries()) {
      const c = cfg(k);
      old.levels[i + 1] = {
        ...(old.levels[i + 1] || {}),
        tableId: c.table || "",
        label: c.label || defaultKindNames[k],
        nameCol: c.fields.Titre || "",
        parentCol: c.fields[k === "streams" ? "Projet" : "Chantier"] || "",
        startCol: c.fields.DateDebut || "",
        endCol: c.fields.DateFin || "",
        statusCol: c.fields.Statut || "",
        responsibleCol: c.fields.Responsable || "",
        orderCol: sortColumn(k, "Ordre") || "",
        priorityCol: sortColumn(k, "Priorite") || "",
        progressCol: c.fields.Avancement || "",
        progressBaseOne: progressBaseOne(k),
        archivedCol: c.fields.Transforme || "",
        manualArchivedCol: c.fields.Archive || "",
      };
    }
    await setWidgetOption("directMapping", old);
    $("mapping").hidden = true;
    await load();
  }
  const installationDialog = $("workspaceInstall");
  function installationKey() {
    return noteDraftScope && "workspace-install-v1:" + noteDraftScope;
  }
  function readInstallation() {
    const key = installationKey();
    if (!key) return;
    try {
      const pending = JSON.parse(sessionStorage.getItem(key));
      if (/^gristHelper_WorkspaceSetup_[a-f0-9]+$/.test(pending?.marker || ""))
        installationPending = pending;
    } catch {}
  }
  function rememberInstallation(pending) {
    installationPending = pending;
    const key = installationKey();
    if (!key) return;
    try {
      if (pending) sessionStorage.setItem(key, JSON.stringify(pending));
      else sessionStorage.removeItem(key);
    } catch {}
  }
  function installationConflicts() {
    const reserved = new Set(installation.names.map(norm));
    return tables.filter(table => reserved.has(norm(table.tableId))).map(table => table.tableId);
  }
  function updateInstallationDialog() {
    const pending = installationPending;
    const conflicts = pending ? [] : installationConflicts();
    $("workspaceInstallTables").textContent = installation.names.join(", ") + ".";
    $("workspaceInstallStatus").textContent = conflicts.length
      ? "Tables déjà présentes : " + conflicts.join(", ") + ". Utilisez le mapping pour conserver cette structure."
      : pending ? "Une installation est en cours. Vous pouvez reprendre la configuration." : "";
    $("workspaceInstallCreate").textContent = pending ? "Reprendre l’installation" : "Créer les tables";
    $("workspaceInstallCreate").disabled = conflicts.length > 0;
  }
  $("workspaceInstallSkip").onclick = () => installationDialog.close();
  installationDialog.addEventListener("cancel", event => {
    if (installing) event.preventDefault();
  });
  $("workspaceInstallCreate").onclick = async () => {
    if (!mappingAllowed) return;
    if (demo || installing || mappingSaving || editing || moving) return;
    installing = mappingSaving = true;
    $("workspaceInstallCreate").disabled = $("workspaceInstallSkip").disabled = true;
    $("workspaceInstallStatus").textContent = "Installation des tables…";
    try {
      await refreshMetadata();
      let created = installationPending && installation.createdTables(tables, meta, installationPending);
      const resuming = !!created;
      if (!created) {
        const conflicts = installationConflicts();
        const marker = installationPending?.marker;
        if (conflicts.length || installationPending?.ids ||
            marker && meta.some(column => column.colId.startsWith(marker + "_")))
          throw Error("Des tables sont déjà présentes. Utilisez le mapping si la structure a changé.");
        const token = crypto.randomUUID().replaceAll("-", "");
        const pending = { marker: "gristHelper_WorkspaceSetup_" + token };
        rememberInstallation(pending);
        const result = await grist.docApi.applyUserActions(installation.create(pending.marker));
        const ids = result?.retValues?.map(value => Number(value?.id));
        if (ids?.length === installation.names.length && ids.every(id => Number.isInteger(id) && id > 0))
          rememberInstallation({ ...pending, ids });
        await refreshMetadata();
        created = installation.createdTables(tables, meta, installationPending);
      }
      if (!created) throw Error("Les tables créées n’ont pas pu être identifiées.");
      if (!installationPending.ids)
        rememberInstallation({ ...installationPending, ids: Object.values(created).map(table => table.id) });
      let plan = installation.finish(created, meta, installationPending);
      if (resuming) {
        const changingTables = new Set(plan.writes.filter(([op]) => op === "ModifyColumn").map(([, table]) => table));
        const existingRows = await Promise.all([...changingTables].map(table => grist.docApi.fetchTable(table)));
        if (existingRows.some(table => rows(table).length))
          throw Error("Des données ont été ajoutées aux tables à configurer. Vérifiez les colonnes dans le mapping.");
      }
      if (plan.writes.length) {
        await grist.docApi.applyUserActions(plan.writes);
        await refreshMetadata();
        const verified = installation.createdTables(tables, meta, installationPending);
        if (!verified) throw Error("La structure n’a pas pu être vérifiée.");
        plan = installation.finish(verified, meta, installationPending);
        if (plan.writes.length) throw Error("La structure n’a pas pu être vérifiée.");
      }
      // Build both formula sets after the source references are in place.
      const config = kind => plan.mapping[kind];
      const getColumn = (kind, field) => meta.find(column =>
        column.table === config(kind).table && column.colId === config(kind).fields[field]);
      const formulaWrites = () => [
        ...window.workspaceAccess.prepare(plan.mapping, meta).formulaActions,
        ...window.workspaceMeetingMetadata.plan(config, getColumn, meta),
      ];
      const formulas = formulaWrites();
      if (formulas.length) {
        await grist.docApi.applyUserActions(formulas);
        await refreshMetadata();
        if (formulaWrites().length) throw Error("Les formules du suivi n’ont pas pu être vérifiées.");
      }
      await saveTrackingMapping(plan.mapping);
      rememberInstallation(null);
      installationDialog.close();
      message("Les tables et les formules de droits sont créées. Le mapping est enregistré. Les restrictions peuvent être activées depuis Mapping.");
    } catch (error) {
      $("workspaceInstallStatus").textContent = "Installation interrompue : " + error.message;
    } finally {
      installing = mappingSaving = false;
      $("workspaceInstallCreate").disabled = $("workspaceInstallSkip").disabled = false;
      $("workspaceInstallCreate").textContent = installationPending ? "Reprendre l’installation" : "Créer les tables";
    }
  };
  const accessDialog = $("workspaceAccess");
  const accessStatus = $("workspaceAccessStatus");
  let checkingAccess = false;
  async function accessPlan() {
    await refreshMetadata();
    const schema = window.workspaceAccess.prepare(mapping, meta);
    const [resources, rules, directory, shares] = await Promise.all(
      ["_grist_ACLResources", "_grist_ACLRules", schema.tables.team, "_grist_Shares"]
        .map(table => grist.docApi.fetchTable(table).then(rows)),
    );
    const policy = window.workspaceAccess.rulesPlan(schema, resources, rules);
    if (!policy.active && shares.some(share => JSON.parse(share.options || "{}")?.publish))
      throw Error("Le document contient un partage public de formulaire. Vérifiez ses accès dans Grist avant l’activation.");
    let directoryError = "";
    try { window.workspaceAccess.validateDirectory(directory, schema.email); }
    catch (error) { directoryError = error.message; }
    return { ...schema, ...policy, directoryError, count: directory.length };
  }
  function showAccessPlan(plan) {
    $("workspaceAccessPrepare").disabled = plan.active || !plan.formulaActions.length;
    $("workspaceAccessActivate").disabled = plan.active || !!plan.directoryError;
    const state = plan.active ? "Restrictions actives." : plan.formulaActions.length
      ? "Les formules sont prêtes à installer." : "Les formules sont installées.";
    accessStatus.textContent = state + (plan.directoryError
      ? " " + plan.directoryError : ` ${plan.count} adresse(s) vérifiée(s) dans l’annuaire.`);
  }
  async function manageAccess(mode) {
    if (!mappingAllowed) return;
    if (checkingAccess) return;
    checkingAccess = true;
    $("workspaceAccessPrepare").disabled = $("workspaceAccessActivate").disabled = $("workspaceAccessClose").disabled = true;
    accessStatus.textContent = "Vérification du mapping et des règles Grist…";
    try {
      let plan = await accessPlan();
      if (mode === "prepare" && !plan.active && plan.formulaActions.length) {
        await grist.docApi.applyUserActions(plan.formulaActions);
        plan = await accessPlan();
      }
      if (mode === "activate" && !plan.active && !plan.directoryError) {
        await grist.docApi.applyUserActions([...plan.formulaActions, ...plan.actions]);
        plan = await accessPlan();
        if (plan.active) await load();
      }
      showAccessPlan(plan);
    } catch (error) {
      accessStatus.textContent = "Configuration des droits : " + error.message;
    } finally {
      checkingAccess = false;
      $("workspaceAccessClose").disabled = false;
    }
  }
  $("workspaceAccessPrepare").onclick = () => manageAccess("prepare");
  $("workspaceAccessActivate").onclick = () => manageAccess("activate");
  $("workspaceAccessClose").onclick = () => accessDialog.close();
  accessDialog.addEventListener("cancel", event => {
    if (checkingAccess) event.preventDefault();
  });
  const identityDialog = $("workspaceIdentity");
  const identityStatus = $("workspaceIdentityStatus");
  const identityCreate = $("workspaceIdentityCreate");
  const identityClose = $("workspaceIdentityClose");
  identityClose.onclick = () => identityDialog.close();
  identityDialog.addEventListener("cancel", event => {
    if (identityClose.disabled) event.preventDefault();
  });
  async function identityPlan() {
    await refreshMetadata();
    const team = mappedTableId("team");
    const email = col("team", "Email");
    if (!["Text", "Any"].includes(email?.type)) throw Error("Mappez la colonne E-mail de l’équipe.");
    const [directory, resources, rules] = await Promise.all(
      [team, "_grist_ACLResources", "_grist_ACLRules"].map(id => grist.docApi.fetchTable(id).then(rows)),
    );
    return window.workspaceIdentity.plan({ team, emailColumn: email.colId, directory, tables, columns: meta, resources, rules });
  }
  identityCreate.onclick = async () => {
    if (!mappingAllowed) return;
    if (editing || moving || mappingSaving) return;
    identityCreate.disabled = identityClose.disabled = mappingSaving = true;
    identityStatus.textContent = "Vérification de l’annuaire et des règles Grist…";
    let success = false;
    try {
      const actions = await identityPlan();
      if (actions.length) await grist.docApi.applyUserActions(actions);
      if ((await identityPlan()).length) throw Error("Grist n’a pas confirmé la configuration.");
      success = true;
      identityStatus.textContent = "Identification configurée. Vérifiez le résultat dans Me concernant, puis avec Voir en tant que.";
      if (personalActive) {
        await refreshPersonalIdentity();
        render();
      }
    } catch (error) {
      identityStatus.textContent = "Configuration à vérifier : " + error.message;
    } finally {
      identityClose.disabled = mappingSaving = false;
      identityCreate.disabled = success;
    }
  };
  const meetingMetadataDialog = $("workspaceMeetingMetadata");
  const meetingMetadataStatus = $("workspaceMeetingMetadataStatus");
  const meetingMetadataCreate = $("workspaceMeetingMetadataCreate");
  const meetingMetadataClose = $("workspaceMeetingMetadataClose");
  meetingMetadataClose.onclick = () => meetingMetadataDialog.close();
  meetingMetadataDialog.addEventListener("cancel", event => {
    if (meetingMetadataClose.disabled) event.preventDefault();
  });
  meetingMetadataCreate.onclick = async () => {
    if (!mappingAllowed) return;
    if (editing || moving || mappingSaving) return;
    meetingMetadataCreate.disabled = meetingMetadataClose.disabled = mappingSaving = true;
    meetingMetadataStatus.textContent = "Vérification des colonnes et du mapping…";
    try {
      await refreshMetadata();
      const plan = () => window.workspaceMeetingMetadata.plan(cfg, col, meta);
      const actions = plan();
      if (actions.length) {
        await grist.docApi.applyUserActions(actions);
        await load();
        if (plan().length) throw Error("Grist n’a pas confirmé les colonnes.");
      }
      meetingMetadataStatus.textContent = "Les titres et les dates sont disponibles via les points et actions accessibles.";
    } catch (error) {
      meetingMetadataStatus.textContent = "Configuration à vérifier : " + error.message;
    } finally {
      meetingMetadataCreate.disabled = meetingMetadataClose.disabled = mappingSaving = false;
    }
  };
  $("mapping").onclick = async (e) => {
    if (!mappingAllowed) return;
    if (e.target.id === "configureMeetingMetadata") {
      if (editing || moving || mappingSaving) return;
      meetingMetadataStatus.textContent = "";
      meetingMetadataDialog.showModal();
      return;
    }
    if (e.target.id === "configureIdentity") {
      if (editing || moving || mappingSaving) return;
      identityCreate.disabled = false;
      identityStatus.textContent = "";
      identityDialog.showModal();
      return;
    }
    if (e.target.id === "configureDefaults") {
      if (editing || moving || mappingSaving) return;
      e.target.disabled = true;
      mappingSaving = true;
      try {
        await refreshMetadata();
        const { changes, issues } = accountDefaultsPlan();
        if (changes.length) {
          await grist.docApi.applyUserActions(changes);
          await refreshMetadata();
        }
        $("defaultsStatus").textContent = [changes.length ? "Valeurs par défaut activées pour les colonnes configurables." :
          !issues.length ? "Les valeurs par défaut sont déjà actives." : "", ...issues].filter(Boolean).join(" ");
      } catch (error) {
        $("defaultsStatus").textContent = "Configuration impossible dans Grist : " + error.message;
      } finally {
        mappingSaving = false;
        e.target.disabled = false;
      }
      return;
    }
    if (e.target.id === "configureAccess") {
      if (editing || moving || mappingSaving) return;
      accessDialog.showModal();
      await manageAccess("check");
      return;
    }

    if (e.target.id === "installTables") {
      if (editing || moving || mappingSaving) return;
      updateInstallationDialog();
      installationDialog.showModal();
      return;
    }

    if (e.target.dataset.createProgress) {
      if (demo || !editionEnabled) {
        message(
          "Activez le mode Édition pour créer une colonne dans Grist.",
          true,
        );
        return;
      }
      const k = e.target.dataset.createProgress,
        table = draft[k]?.table;
      if (!table) return;
      e.target.disabled = true;
      try {
        await refreshMetadata();
        if (!meta.some((m) => m.table === table && m.colId === "Avancement"))
          await grist.docApi.applyUserActions([
            [
              "AddColumn",
              table,
              "Avancement",
              { type: "Numeric", isFormula: false, formula: "" },
            ],
          ]);
        await refreshMetadata();
        draft[k].fields.Avancement = "Avancement";
        mappingUI();
        message(
          "Colonne Avancement disponible. Enregistrez le mapping pour l’utiliser.",
        );
      } catch (err) {
        message("Création de la colonne impossible : " + err.message, true);
        e.target.disabled = false;
      }
      return;
    }
    if (e.target.dataset.addExtra) {
      const k = e.target.dataset.addExtra;
      draft[k] ||= { fields: {} };
      draft[k].extraFields ||= [];
      let n = 1;
      while (draft[k].extraFields.some((x) => x.id === "extra_" + n)) n++;
      draft[k].extraFields.push({
        id: "extra_" + n,
        label: "Champ supplémentaire " + n,
      });
      mappingUI();
      return;
    }
    if (e.target.dataset.removeExtra) {
      const k = e.target.dataset.extraKind,
        id = e.target.dataset.removeExtra;
      draft[k].extraFields = draft[k].extraFields.filter((x) => x.id !== id);
      delete draft[k].fields[id];
      mappingUI();
      return;
    }
    if (e.target.id === "detect") {
      draft = detect(draft, true);
      mappingUI();
    }
    if (e.target.id === "applyMapping") {
      if (demo) {
        message("Mapping de démonstration : aucune configuration enregistrée.");
        return;
      }
      if (mappingSaving) return;
      // Read the visible controls as one snapshot, including selections whose change event is pending.
      const saved = structuredClone(draft);
      for (const select of $("mapping").querySelectorAll(
        "select[data-map][data-field]",
      )) {
        const { map: kind, field } = select.dataset;
        saved[kind] ||= { fields: {} };
        if (field === "table") saved[kind].table = select.value;
        else saved[kind].fields[field] = select.value;
      }
      for(const input of $("mapping").querySelectorAll('[data-kind-label]')) {
        const kind=input.dataset.kindLabel;
        saved[kind] ||= {fields:{}};
        saved[kind].label=input.value.trim();
      }
      for(const input of $("mapping").querySelectorAll('[data-label-kind][data-label-field]')) {
        const kind=input.dataset.labelKind;
        saved[kind] ||= {fields:{}};
        saved[kind].fieldLabels ||= {};
        saved[kind].fieldLabels[input.dataset.labelField]=input.value.trim();
      }
      for(const input of $("mapping").querySelectorAll('[data-progress-base]'))
        saved[input.dataset.progressBase].progressBaseOne=input.checked;
      for(const input of $("mapping").querySelectorAll('[data-extra-kind][data-extra-label]')) {
        const extra=saved[input.dataset.extraKind]?.extraFields?.find(e=>e.id===input.dataset.extraLabel);
        if(extra)extra.label=input.value.trim();
      }
      mappingSaving = true;
      try {
        for (const [kind, c] of Object.entries(saved)) {
          const table=tables.find(t=>t.tableId===c.table);
          if(c.table && !table)throw Error(`La table « ${c.table} » pour ${(schemas[kind] || teamSchema).label} est introuvable. Sélectionnez sa table actuelle.`);
          if(table)c.tableRef=table.id;else delete c.tableRef;
          c.columnRefs={};
          for(const [field,name] of Object.entries(c.fields||{})) {
            const column=meta.find(m=>m.table===c.table && m.colId===name);
            if(column)c.columnRefs[field]=column.id;
          }
          if (
            c.fields?.Responsable &&
            c.fields.Responsable === c.fields.ResponsableDiPSi
          )
            throw Error(
              `${schemas[kind].label} : Responsable et Responsable externe doivent utiliser deux colonnes différentes. Laissez Responsable externe non mappé si nécessaire.`,
            );
          if (saved.team?.table && c.fields?.ResponsableDiPSi && c.fields.ResponsableDiPSi !== cfg(kind).fields?.ResponsableDiPSi) {
            const external = meta.find(column => column.table === c.table && column.colId === c.fields.ResponsableDiPSi);
            if (external && !["Text", "Any"].includes(external.type))
              throw Error(`${schemas[kind].label} : mappez Responsable externe vers une colonne Texte.`);
          }
        }
        const notes = saved.notes;
        const internal = notes?.fields?.ParticipantsInternes;
        const external = notes?.fields?.ParticipantsExternes;
        if (internal && internal === external)
          throw Error("Les participants internes et externes doivent utiliser deux colonnes différentes.");
        for (const [field, name] of [["ParticipantsInternes", internal], ["ParticipantsExternes", external]]) {
          if (!name || name === cfg("notes").fields?.[field]) continue;
          const column = meta.find(m => m.table === notes.table && m.colId === name);
          if (!column) continue;
          if (field === "ParticipantsInternes" && (!/^Ref(List)?:/.test(column.type) ||
              saved.team?.table && column.type.split(":")[1] !== saved.team.table))
            throw Error("Mappez Participants internes sur une liste de références vers Équipe.");
          if (field === "ParticipantsExternes" && !["Text", "Any"].includes(column.type))
            throw Error("Mappez Participants externes sur une colonne Texte.");
        }
        const used = Object.values(saved)
          .map((c) => c.table)
          .filter(Boolean);
        if (new Set(used).size !== used.length)
          throw Error("Choisissez une table distincte pour chaque objet.");
        for (const [kind, fields] of Object.entries(links))
          for (const [field, target] of Object.entries(fields)) {
            const source = saved[kind];
            const m = meta.find(
              (x) =>
                x.table === source?.table &&
                x.colId === source?.fields?.[field],
            );
            if (
              /^Ref(List)?:/.test(m?.type || "") &&
              saved[target]?.table &&
              m.type.split(":")[1] !== saved[target].table
            )
              throw Error(
                "La référence " +
                  schemas[kind].label +
                  "." +
                  field +
                  " pointe vers une autre table.",
              );
          }
        for (const [kind, c] of Object.entries(saved))
          for (const extra of c.extraFields || []) {
            const column = c.fields?.[extra.id];
            if (
              column &&
              Object.entries(c.fields).some(
                ([f, col]) => f !== extra.id && col === column,
              )
            )
              throw Error(
                `La colonne ${column} est déjà mappée dans ${schemas[kind].label}. Renommez le champ existant ou choisissez une autre colonne.`,
              );
          }
        const instanceConfig=instanceManager.mappingConfig(
          meta.find(c=>c.table===saved.notes?.table && c.colId===saved.notes?.fields?.Instance),
          saved.team?.table, Object.values(saved).map(c=>c.table).filter(Boolean));
        await instanceManager.saveMapping(instanceConfig);
        await saveTrackingMapping(saved);
        rememberInstallation(null);
      } catch (err) {
        message("Mapping : " + err.message, true);
      } finally {
        mappingSaving = false;
      }
    }
  };
  const instanceManager = window.createInstanceManager({
    reference:()=>col("notes","Instance"), nameColumn:()=>instanceNameColumn(col("notes","Instance")),
    columns:table=>meta.filter(c=>c.table===table), protectedTable:table=>Object.values(mapping).some(c=>c.table===table),
    teamTable:()=>cfg("team").table, people:()=>tableRows(cfg("team").table).map(p=>({id:p.id,label:teamChoice(p)})),
    identity:()=>personalIdentity.id, refreshIdentity:refreshPersonalIdentity, writable:()=>editionEnabled&&!demo, editing:()=>!!editing||moving,
    refreshMetadata, rows, normalize:norm, message, searchableSelect, setOption:setWidgetOption,
    canConfigure:()=>mappingAllowed,
    openMapping:async()=>{
      if(!mappingAllowed)return;
      $("mapping").dataset.phoneAccess="true";
      if($("mapping").hidden)await $("mappingButton").onclick();
      $("mappingContent").querySelector("[data-instance-mapping]")?.scrollIntoView({block:"nearest"});
    },
    updateReferences:(table,records)=>refRows.set(table,records),
  });
  window.createMeetingFollowup?.({
    data:()=>data, view:()=>view, config:cfg, column:col, value:val, display:displayValue,
    values, targets, forwardedPoints, pointProjects, noteProjects, projectOf, title, fieldLabel, dateText, activityFor, activityLabel, meetingOrigin,
    referenceText:refText, normalize:norm, archived, searchableSelect, selection:()=>selection,
    busy:()=>!!editing||moving, showArchived:()=>$("showArchived").checked,
    message, openRecord:(kind,id)=>selectRecord(kind,id,null),
  });
  window.createActionFollowup?.({
    actions: () => (data.actions || []).filter(row => !transformed("actions", row) && nativeMatch("actions", row)),
    projects: actionFollowupProjects,
    owners: row => [
      ...ownerOptions("actions", row).filter(([, label]) => label.trim()).map(([id, label]) => ["internal:" + id, label]),
      ...filterValues("actions", row, "ResponsableDiPSi").filter(label => label.trim())
        .map(label => ["external:" + label, label + " (externe)"]),
    ],
    title, display: (row, field) => displayValue("actions", row, field), activityFor, activityLabel,
    origin: row => {
      const origin = meetingOrigin("actions", row);
      return origin ? meetingOriginLabel(origin) : "";
    },
    date: row => dateText(val("actions", row, "DateFin")).replace(/^(\d{4})-(\d{2})-(\d{2})$/, "$3/$2/$1"),
    normalize: norm,
    archived: row => archived("actions", row),
    searchableSelect,
    busy: () => !!editing || moving,
    showArchived: () => $("showArchived").checked,
    showClosed: () => $("showClosed").checked, closed: row => closed("actions", row),
    view: () => view,
    message,
    openRecord: id => selectRecord("actions", id, null),
  });
  init();
})();
