// src/canonical/controlEdges.ts
var controlEdgesAt = (doc, from, to) => {
  const innerEdge = (position, side) => {
    const resolved = doc.resolve(position);
    return resolved.parent.type.name === "sdt" && resolved.parentOffset === (side === "start" ? 0 : resolved.parent.content.size);
  };
  return {
    ...innerEdge(from, "start") ? { start: true } : {},
    ...innerEdge(to, "end") ? { end: true } : {}
  };
};
export {
  controlEdgesAt
};
