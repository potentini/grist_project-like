module.exports = ({ shared = false, renamedLevels = false, adaptiveColumns = false, statuses = false } = {}) => {
  const tables = [
    { id: 1, tableId: "Projets" },
    { id: 2, tableId: "Chantiers" },
    { id: 3, tableId: "Taches" },
  ];
  const db = {
    Projets: [
      { id: 1, Titre: "Zeta" },
      { id: 2, Titre: "Alpha" },
    ],
    Chantiers: [
      { id: 1, Titre: "Z chantier", Projet: 1 },
      { id: 2, Titre: "A chantier", Projet: 1, DateFin: "2026-09-20" },
    ],
    Taches: [
      {
        id: 1,
        Titre: "Tard",
        Chantier: 1,
        DateFin: "2026-12-20",
        Ordre: 1,
        Priorite: "Basse",
        Avancement: 0.1,
      },
      {
        id: 2,
        Titre: "Tôt",
        Chantier: 1,
        DateFin: "2026-11-20",
        Ordre: 2,
        Priorite: "Haute",
        Avancement: 0.2,
      },
      {
        id: 3,
        Titre: "Sans date",
        Chantier: 1,
        Ordre: 3,
        Priorite: "Basse",
      },
    ],
  };
  let next = 0;
  const meta = tables.flatMap((t) =>
    [
      "Titre",
      "Projet",
      "Chantier",
      "DateDebut",
      "DateFin",
      "Ordre",
      "Priorite",
      "Avancement",
    ].map((colId) => ({
      id: ++next,
      parentId: t.id,
      table: t.tableId,
      colId,
      label: colId,
      type:
        colId === "Projet"
          ? "Ref:Projets"
          : colId === "Chantier"
            ? "Ref:Chantiers"
            : colId === "Ordre" || colId === "Avancement"
              ? "Numeric"
              : colId === "Priorite"
                ? "Choice"
                : "Text",
      isFormula: false,
      widgetOptions:
        colId === "Priorite"
          ? JSON.stringify({ choices: ["Haute", "Basse"] })
          : "",
    })),
  );
  if (shared) {
    db.Chantiers[0].Projet = ["L", 1, 2];
    db.Chantiers[1].Projet = ["L", 1];
    db.Taches[0].Chantier = ["L", 1, 2];
    db.Taches[1].DateDebut = "2026-11-12";
    for (const column of meta.filter(column => ["Projet", "Chantier"].includes(column.colId)))
      column.type = column.type.replace("Ref:", "RefList:");
  }
  const kinds = ["projects", "streams", "tasks"];
  const mapping = Object.fromEntries(
    kinds.map((k, i) => [
      k,
      {
        table: tables[i].tableId,
        ...(renamedLevels ? { label: ["Portefeuilles", "Livrable", "Étape"][i] } : {}),
        fields: {
          Titre: "Titre",
          DateDebut: "DateDebut",
          DateFin: "DateFin",
          Ordre: "Ordre",
          Projet: i === 1 ? "Projet" : "",
          Chantier: i === 2 ? "Chantier" : "",
          Avancement: "Avancement",
          extra_priority: "Priorite",
        },
        extraFields: [{ id: "extra_priority", label: "Priorité" }],
        progressBaseOne: true,
      },
    ]),
  );
  const levels = Object.fromEntries(
    kinds.map((k, i) => [
      i + 1,
      {
        tableId: tables[i].tableId,
        nameCol: "Titre",
        parentCol: i === 1 ? "Projet" : "Chantier",
        startCol: "DateDebut",
        endCol: "DateFin",
        progressCol: "Avancement",
        progressBaseOne: true,
        orderCol: "Ordre",
        priorityCol: "Priorite",
      },
    ]),
  );
  if (adaptiveColumns) {
    db.Projets[0].Statut = "En attente de validation par le comité de pilotage et les partenaires du projet";
    meta.push({ id: ++next, parentId: 1, table: "Projets", colId: "Statut", label: "Statut", type: "Text" });
    levels[1].statusCol = "Statut";
    levels[1].extraFields = [{ id: "portfolioOrder", label: "Position dans le portefeuille de projets", colId: "Ordre" }];
  }
  if (statuses) {
    tables.push({ id: 8, tableId: "Statuts" });
    for (const [colId, label] of [["Libell_", "Libellé"], ["Cat_gorie", "Catégorie"], ["Code", "Code"],
      ["Couleur", "Couleur"], ["Ordre", "Ordre"], ["Symbole", "Symbole"]])
      meta.push({ id: ++next, parentId: 8, table: "Statuts", colId, label, type: "Text" });
    db.Statuts = [
      { id: 5, Code: "TERMINE", Libell_: "Livré", Cat_gorie: "Terminé", Couleur: "#7FC7E8", Ordre: 50, Symbole: "✓" },
      { id: 9, Code: "EN_ATTENTE", Libell_: "En attente", Cat_gorie: "Ouvert", Couleur: "#F3D44F", Ordre: 30, Symbole: "‖" },
      { id: 12, Code: "ANNULE", Libell_: "Annulé", Cat_gorie: "Annulé", Couleur: "#818387", Ordre: 60, Symbole: "×" },
    ];
    meta.push({ id: ++next, parentId: 3, table: "Taches", colId: "Statut", label: "Statut", type: "Ref:Statuts" });
    levels[3].statusCol = "Statut";
    db.Taches[0].Statut = 9;
    db.Taches[1].Statut = 5;
    db.Taches[2].Statut = 12;
  }
  window.timelineMeta = meta;
  window.db = db;
  window.writes = [];
  let opts = JSON.parse(
    sessionStorage.getItem("sorting-options") || "null",
  ) || { projectWorkspaceMappingV1: mapping, directMapping: { levels } };
  let callback, recordsCallback;
  const nativeParents = shared && new URLSearchParams(location.search).has("nativeParents");
  window.setTimelineProjects = ids => recordsCallback(db.Projets.filter(row => ids.includes(row.id)));
  window.grist = {
    ready() {},
    onOptions(cb) {
      callback = cb;
      cb(opts);
    },
    onRecords(cb) {
      recordsCallback = cb;
      if (nativeParents) {
        window.setTimelineProjects([2]);
        return;
      }
      if (
        location.pathname.endsWith("timeline.html") ||
        location.port === "8767"
      )
        cb([]);
    },
    selectedTable: { getTableId: async () => nativeParents ? "Projets" : null },
    getOption: async (key) => opts[key],
    setOption: async (key, value) => {
      opts = { ...opts, [key]: value };
      sessionStorage.setItem("sorting-options", JSON.stringify(opts));
      callback(opts);
    },
    docApi: {
      fetchTable: async (id) =>
        id === "_grist_ACLResources" ? [{id:1,tableId:"",colIds:""}] : id === "_grist_Tables"
          ? tables
          : id === "_grist_Tables_column"
            ? meta
            : db[id] || [],
      applyUserActions: async (actions) => {
        window.writes.push(...actions);
        for (const [op, table, id, fields] of actions)
          if (op === "UpdateRecord")
            Object.assign(
              db[table].find((r) => r.id === id),
              fields,
            );
        return [];
      },
    },
  };
};
