/* Starter Grist schema, derived from the fields accepted by the widget. */
window.workspaceInstallation = (schemas, links) => {
  const names = {
    projects: "Projets", streams: "Chantiers", tasks: "Taches", notes: "Notes",
    points: "Points", actions: "Actions", team: "Collaborateurs", instances: "Instances",
  };
  const statuses = ["À faire", "En cours", "Bloqué", "Terminé"];
  const types = {
    Date: "Date", DateDebut: "Date", DateFin: "Date", Archive: "Bool", Transforme: "Bool",
    Avancement: "Numeric", Ordre: "Int",
  };
  const definitions = Object.fromEntries(Object.entries(names).map(([kind, name]) => [
    kind, {
      name,
      columns: schemas[kind].fields.map(id => {
        const extraTarget = { Responsable: "team", ParticipantsInternes: "team", Instance: "instances" };
        const target = links[kind]?.[id] || extraTarget[id];
        const list = ["ParticipantsInternes", "PointsReportes", "Projets", "Chantiers", "Taches"].includes(id) ||
          kind === "streams" && id === "Projet" || kind === "tasks" && id === "Chantier" ||
          kind === "actions" && ["Projet", "Chantier", "Tache"].includes(id);
        if (target) return { id, target, reference: list ? "RefList" : "Ref",
          show: target === "team" ? "Prenom" : target === "instances" ? "Nom" : "Titre" };
        if (id === "Statut" || id === "Etat") return {
          id, type: "Choice",
          widgetOptions: JSON.stringify({ choices: id === "Statut" ? statuses : ["Brouillon", "Prévue", "Tenue", "Annulée"] }),
        };
        if (kind === "notes" && id === "Titre") return {
          id, type: "Text", formula: 'return $Nom or ($Instance.Nom if $Instance else "")',
        };
        return { id, type: types[id] || "Text" };
      }),
    },
  ]));

  function create(marker) {
    return Object.entries(definitions).map(([kind, { name, columns }]) => [
      "AddTable", name, [
        ...columns.map(({ id, type, widgetOptions }) => ({
          id, type: type || "Text", isFormula: false, formula: "", ...(widgetOptions ? { widgetOptions } : {}),
        })),
        { id: marker + "_" + kind, type: "Text", isFormula: false, formula: "" },
      ],
    ]);
  }

  function createdTables(tables, columns, pending) {
    const found = Object.fromEntries(Object.keys(definitions).map((kind, index) => {
      const matches = pending.ids
        ? tables.filter(item => Number(item.id) === Number(pending.ids[index]))
        : tables.filter(item => columns.some(column => column.table === item.tableId && column.colId === pending.marker + "_" + kind));
      return [kind, matches.length === 1 ? matches[0] : null];
    }));
    return Object.values(found).every(Boolean) ? found : null;
  }

  function finish(tables, columns, pending) {
    const writes = [], mapping = {};
    const getColumn = (kind, field) => columns.find(column =>
      column.table === tables[kind].tableId && column.colId === field,
    );
    for (const [kind, { columns: fields }] of Object.entries(definitions)) {
      const { tableId, id } = tables[kind];
      const config = { table: tableId, tableRef: id, fields: {}, columnRefs: {} };
      for (const field of fields) {
        const current = getColumn(kind, field.id);
        const type = field.target ? field.reference + ":" + tables[field.target].tableId : field.type;
        if (!current || (current.type !== type && !(field.target && current.type === "Text")) ||
            (current.isFormula && current.formula !== field.formula))
          throw Error("La colonne « " + tableId + "." + field.id + " » a changé. Vérifiez le mapping.");
        config.fields[field.id] = current.colId;
        config.columnRefs[field.id] = current.id;
        if (field.target) {
          const display = getColumn(field.target, field.show);
          if (!display) throw Error("Colonne d’affichage introuvable dans « " + tables[field.target].tableId + " ».");
          if (current.type !== type)
            writes.push(["ModifyColumn", tableId, field.id, { type }]);
          if (current.type !== type || Number(current.visibleCol) !== Number(display.id) || !current.displayCol) {
            writes.push(["UpdateRecord", "_grist_Tables_column", current.id, { visibleCol: display.id }]);
            writes.push(["SetDisplayFormula", tableId, null, field.id, "$" + field.id + "." + display.colId]);
          }
        }
      }
      if (kind !== "instances") mapping[kind] = config;
    }
    // The title formula depends on the instance reference being in place.
    const title = getColumn("notes", "Titre");
    if (!title.isFormula) writes.push(["ModifyColumn", tables.notes.tableId, "Titre", {
      isFormula: true, formula: definitions.notes.columns.find(column => column.id === "Titre").formula,
    }]);
    if (window.workspaceDefaults) {
      const team = tables.team.tableId;
      const defaults = window.workspaceDefaults.plan(team, "Email", (kind, field) => {
        const m = getColumn(kind, field);
        if (!m) return null;
        const reference = definitions[kind].columns.find(column => column.id === field)?.reference;
        return { ...m, table: tables[kind].tableId, type: reference ? reference + ":" + team : m.type };
      });
      writes.push(...defaults.changes);
    }
    for (const kind of Object.keys(definitions)) {
      const marker = pending.marker + "_" + kind;
      if (getColumn(kind, marker)) writes.push(["RemoveColumn", tables[kind].tableId, marker]);
    }
    return { writes, mapping };
  }

  return {
    names: Object.values(names),
    create, createdTables, finish,
  };
};
