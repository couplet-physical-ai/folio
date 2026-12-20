// src/docx/universalMeasure.ts
var UNIVERSAL_MEASURE = /^(-?[0-9]+(?:\.[0-9]+)?)(mm|cm|in|pt|pc|pi)$/u;
var POINTS_PER_UNIT = {
  cm: 72 / 2.54,
  in: 72,
  mm: 72 / 25.4,
  pc: 12,
  pi: 12,
  pt: 1
};
var NUMBERS_PER_POINT = {
  emu: 12700,
  halfPoints: 2,
  hundredthPoints: 100,
  twips: 20
};
var roundHalfAwayFromZero = (value) => value < 0 ? -Math.round(-value) : Math.round(value);
var universalMeasureInPoints = (value) => {
  const match = UNIVERSAL_MEASURE.exec(value);
  if (match === null) {
    return;
  }
  return Number(match[1]) * POINTS_PER_UNIT[match[2]];
};
var universalMeasureAs = (value, unit) => {
  const points = universalMeasureInPoints(value);
  return points === undefined ? undefined : roundHalfAwayFromZero(points * NUMBERS_PER_POINT[unit]);
};
export {
  roundHalfAwayFromZero,
  universalMeasureAs,
  universalMeasureInPoints
};
