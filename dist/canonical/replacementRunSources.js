// src/canonical/replacementRunSources.ts
var replacementRunSources = ({
  paragraph,
  paragraphStart,
  offsets,
  start,
  end,
  direct,
  tracked,
  projection
}) => {
  if (direct.length === tracked.length && direct.every((change, index) => {
    const other = tracked[index];
    return other?.start === change.start && other.end === change.end && other.text === change.text;
  }))
    return;
  const parts = [];
  let target = 0;
  let consumed = start;
  const keepUntil = (limit) => {
    let run = null;
    for (let offset = consumed;offset < limit; offset++) {
      const position = offsets[offset];
      if (position === undefined)
        return false;
      const next = paragraph.nodeAt(position - paragraphStart);
      target++;
      const previous = parts.at(-1);
      if (run !== null && next === run && previous !== undefined) {
        previous.end = target;
        continue;
      }
      const at = projection.addressAt(position, "afterMarkers");
      if (at.isErr())
        return false;
      parts.push({ type: "character", at: at.value, end: target });
      run = next;
    }
    return true;
  };
  for (const change of direct) {
    if (!keepUntil(change.start))
      return;
    consumed = change.end;
    if (change.text === "")
      continue;
    const caret = change.from === change.to;
    const at = projection.addressAt(change.from, caret ? undefined : "afterMarkers");
    if (at.isErr())
      return;
    target += change.text.length;
    parts.push({
      type: caret ? "caret" : "character",
      at: at.value,
      end: target
    });
  }
  if (!keepUntil(end))
    return;
  let shift = -start;
  let partIndex = 0;
  return tracked.map((change) => {
    const from = change.start + shift;
    const to = from + change.text.length;
    shift += change.text.length - (change.end - change.start);
    if (from === to)
      return;
    let part = parts[partIndex];
    while (part !== undefined && part.end <= from) {
      partIndex++;
      part = parts[partIndex];
    }
    const runs = [];
    while (part !== undefined) {
      runs.push({ ...part, end: Math.min(to, part.end) - from });
      if (part.end >= to)
        return runs;
      partIndex++;
      part = parts[partIndex];
    }
    return;
  });
};
export {
  replacementRunSources
};
