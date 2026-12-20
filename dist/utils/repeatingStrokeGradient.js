// src/utils/repeatingStrokeGradient.ts
function repeatingStrokeGradient({
  color,
  direction,
  dashArrayPx
}) {
  const stops = [];
  let start = 0;
  for (const [index, length] of dashArrayPx.entries()) {
    const ink = index % 2 === 0 ? color : "transparent";
    const end = start + length;
    stops.push(`${ink} ${start}px ${end}px`);
    start = end;
  }
  return `repeating-linear-gradient(${direction}, ${stops.join(", ")})`;
}
export {
  repeatingStrokeGradient
};
