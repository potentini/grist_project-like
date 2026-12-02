/* Project only the meeting title and date onto the point or action that refers to it. */
window.workspaceMeetingMetadata = (() => {
  const column = "Suivi_ReunionRepere";
  const identifier = name => /^[A-Za-z_][A-Za-z0-9_]*$/.test(name || "");

  function read(record) {
    try {
      const [id, title, date] = JSON.parse(record?.[column] || "[]");
      if (Number.isSafeInteger(id) && id > 0 && typeof title === "string" && typeof date === "string")
        return { id, title, date };
    } catch {}
    return null;
  }

  function plan(config, getColumn, columns) {
    const notes = config("notes").table;
    const points = config("points").table;
    const title = getColumn("notes", "Titre")?.colId;
    const date = getColumn("notes", "Date")?.colId;
    if (![notes, title, date].every(identifier))
      throw Error("Mappez la table des réunions, son titre et sa date.");
    function resolve(source, field, target, targetKind, name) {
      const spec = getColumn(source, field);
      if (!identifier(spec?.colId) || !identifier(target)) return null;
      const value = "$" + spec.colId;
      if (spec.type === "Ref:" + target) return `${name} = ${value}`;
      if (spec.type === "RefList:" + target) return `${name} = ${value}[0] if len(${value}) == 1 else None`;
      const code = getColumn(targetKind, "Code")?.colId;
      if (["Text", "Any"].includes(spec.type) && identifier(code))
        return `matches = ${target}.lookupRecords(${code}=${value}) if ${value} else []\n${name} = matches[0] if len(matches) == 1 else None`;
      return null;
    }
    const pointOrigin = resolve("points", "NoteOrigine", notes, "notes", "reunion");
    const actionOrigin = resolve("actions", "NoteOrigine", notes, "notes", "reunion");
    const actionPoint = pointOrigin && resolve("actions", "PointOrigine", points, "points", "point");
    const tail = `if not reunion:\n  return ""\ndate = reunion.${date}\njour = date.isoformat()[:10] if hasattr(date, "isoformat") else str(date or "").strip()[:10]\nreturn json.dumps([reunion.id, str(reunion.${title} or ""), jour])`;
    const plans = [];
    if (pointOrigin) plans.push(["points", "import json\n" + pointOrigin + "\n" + tail]);
    if (actionOrigin || actionPoint) {
      const fallback = actionPoint ? `\nif not reunion:\n  ${actionPoint.replaceAll("\n", "\n  ")}\n  return point.${column} if point else ""` : "";
      plans.push(["actions", "import json\n" + (actionOrigin || "reunion = None") + fallback + "\n" + tail]);
    }
    if (plans.length > 1 && points === config("actions").table) throw Error("Mappez des tables distinctes pour Points et Actions.");
    if (!plans.length) throw Error("Mappez la réunion d’origine dans Points ou Actions.");
    return plans.flatMap(([kind, formula]) => {
      const table = config(kind).table;
      if (!identifier(table) || table === notes) throw Error("Vérifiez les tables mappées pour les points et les actions.");
      const current = columns.find(item => item.table === table && item.colId === column);
      if (!current) return [["AddVisibleColumn", table, column, { type: "Text", isFormula: true, formula, label: "Repère de la réunion d’origine" }]];
      if (current.type === "Text" && current.isFormula && current.formula?.trim() === formula) return [];
      throw Error(`La colonne ${table}.${column} existe déjà avec une autre formule.`);
    });
  }

  return { read, plan };
})();
