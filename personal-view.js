(() => {
  "use strict";
  const hierarchy = ["projects", "streams", "tasks"];

  function collect({ data, visible, owns, targets, actionAssociations }) {
    const groups = {};
    const byKind = {};
    function add(kind, getReason) {
      const entries = (data[kind] || []).filter(row => visible(kind, row)).flatMap(row => {
        const direct = owns(kind, row);
        const reason = direct ? null : getReason(row);
        return direct || reason ? [{ kind, row, direct, reason }] : [];
      });
      groups[kind] = entries;
      byKind[kind] = new Map(entries.map(entry => [entry.row.id, entry]));
    }
    function inScope(kind, rows) {
      return rows.map(row => byKind[kind].get(row.id)).find(Boolean);
    }
    function workLink(kind, row) {
      const projectField = kind === "points" ? "Projets" : "Projet";
      return inScope("tasks", targets(kind, row, "Taches")) ||
        inScope("streams", targets(kind, row, "Chantiers")) ||
        inScope("projects", targets(kind, row, projectField));
    }

    add("projects", () => null);
    add("streams", row => inScope("projects", targets("streams", row, "Projet")));
    add("tasks", row => inScope("streams", targets("tasks", row, "Chantier")));
    add("notes", row => workLink("notes", row));

    const forwarded = new Map();
    for (const meeting of groups.notes) {
      for (const point of targets("notes", meeting.row, "PointsReportes")) {
        if (!forwarded.has(point.id)) forwarded.set(point.id, meeting);
      }
    }
    add("points", row => workLink("points", row) ||
      inScope("notes", targets("points", row, "NoteOrigine")) || forwarded.get(row.id));
    add("actions", row => actionAssociations(row).map(([kind, parent]) => byKind[kind].get(parent.id)).find(Boolean) ||
      inScope("points", targets("actions", row, "PointOrigine")) ||
      inScope("notes", targets("actions", row, "NoteOrigine")));

    return groups;
  }

  window.workspacePersonal = { collect, hierarchy };
})();
