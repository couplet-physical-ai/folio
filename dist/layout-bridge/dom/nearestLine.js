// src/layout-bridge/dom/nearestLine.ts
function nearestLine(lines, y) {
  let nearest = null;
  let distance = Infinity;
  let centerDistance = Infinity;
  for (const line of lines) {
    const { top, bottom } = line.getBoundingClientRect();
    const edge = Math.max(top - y, y - bottom, 0);
    const center = Math.abs(y - (top + bottom) / 2);
    if (edge < distance || edge === distance && center < centerDistance) {
      nearest = line;
      distance = edge;
      centerDistance = center;
    }
  }
  return nearest;
}
export {
  nearestLine
};
