// src/utils/paintedPositions.ts
var START_ATTRIBUTE = "data-pm-start";
var END_ATTRIBUTE = "data-pm-end";
var TABLE_START_ATTRIBUTE = "data-table-pm-start";
var CONTENT_CONTROL_ATTRIBUTE = "data-sdt-pm-pos";
var PAINTED_START_SELECTOR = `[${START_ATTRIBUTE}]`;
var PAINTED_RANGE_SELECTOR = `[${START_ATTRIBUTE}][${END_ATTRIBUTE}]`;
var PAINTED_POSITION_SELECTOR = [
  START_ATTRIBUTE,
  END_ATTRIBUTE,
  TABLE_START_ATTRIBUTE
].map((attribute) => `[${attribute}]`).join(", ");
var paintedStartSelector = (position) => `[${START_ATTRIBUTE}="${String(position)}"]`;
var PAINTED_POSITION_ATTRIBUTES = new Set([
  START_ATTRIBUTE,
  END_ATTRIBUTE,
  TABLE_START_ATTRIBUTE,
  CONTENT_CONTROL_ATTRIBUTE
]);
var readPosition = (element, key) => {
  const value = element.dataset[key];
  return value === undefined || value === "" ? undefined : Number(value);
};
var readPaintedStart = (element) => readPosition(element, "pmStart");
var readPaintedEnd = (element) => readPosition(element, "pmEnd");
var readPaintedTableStart = (element) => readPosition(element, "tablePmStart");
var readPaintedContentControlKey = (element) => element.dataset["sdtPmPos"];
var hasPaintedStart = (element) => readPaintedStart(element) !== undefined;
var hasPaintedRange = (element) => readPaintedStart(element) !== undefined && readPaintedEnd(element) !== undefined;
var writePaintedStart = (element, position) => {
  element.dataset["pmStart"] = String(position);
};
var writePaintedEnd = (element, position) => {
  element.dataset["pmEnd"] = String(position);
};
var writePaintedRange = (element, start, end) => {
  if (start !== undefined)
    writePaintedStart(element, start);
  if (end !== undefined)
    writePaintedEnd(element, end);
};
var writePaintedTableStart = (element, position) => {
  element.dataset["tablePmStart"] = String(position);
};
var writePaintedContentControlKey = (element, position) => {
  element.dataset["sdtPmPos"] = String(position);
};
var shiftPosition = (element, key, delta) => {
  const value = element.dataset[key];
  if (value === undefined)
    return;
  const position = Number(value);
  if (Number.isFinite(position))
    element.dataset[key] = String(position + delta);
};
var shiftPaintedPositions = (root, delta) => {
  for (const element of root.querySelectorAll(PAINTED_POSITION_SELECTOR)) {
    shiftPosition(element, "pmStart", delta);
    shiftPosition(element, "pmEnd", delta);
    shiftPosition(element, "tablePmStart", delta);
  }
};
export {
  PAINTED_POSITION_ATTRIBUTES,
  PAINTED_POSITION_SELECTOR,
  PAINTED_RANGE_SELECTOR,
  PAINTED_START_SELECTOR,
  hasPaintedRange,
  hasPaintedStart,
  paintedStartSelector,
  readPaintedContentControlKey,
  readPaintedEnd,
  readPaintedStart,
  readPaintedTableStart,
  shiftPaintedPositions,
  writePaintedContentControlKey,
  writePaintedEnd,
  writePaintedRange,
  writePaintedStart,
  writePaintedTableStart
};
