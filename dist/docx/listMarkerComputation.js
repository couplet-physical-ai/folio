// src/docx/listMarkerComputation.ts
import { panic } from "better-result";
import { bulletMarkerFontName, convertBulletToUnicode } from "./bulletMarkers.js";
import { resolveListTemplate } from "./listTemplate.js";
import { isNumberingReference } from "./numberingReference.js";
import { holdsOnlySectionMark } from "./sectionMarkNumbering.js";
var LEVELS_PER_INSTANCE = 16;
var startedLevelKey = (numId, level) => numId * LEVELS_PER_INSTANCE + level;
var counterCells = new WeakMap;
var UNSET_COUNTERS = Array.from({
  length: 9
}).fill(Number.NaN);
var cellArray = (cell, values) => {
  const array = [...values];
  counterCells.set(array, cell);
  return array;
};
var counterCellOf = (values) => counterCells.get(values) ?? panic("A list counter array has no cell.");
var snapshotListCounters = (counters) => {
  const cells = new Map;
  const cellOf = (values) => {
    const cell = counterCellOf(values);
    if (!cells.has(cell))
      cells.set(cell, [...values]);
    return cell;
  };
  return {
    listCounters: [...counters.listCounters].map(([numId, values]) => [numId, cellOf(values)]),
    abstractCounters: [...counters.abstractCounters].map(([abstractNumId, values]) => [abstractNumId, cellOf(values)]),
    cells,
    startedLevels: [...counters.startedLevels]
  };
};
var restoreListCounters = (counters, snapshot) => {
  const arrays = new Map([...snapshot.cells].map(([cell, values]) => [
    cell,
    cellArray(cell, values)
  ]));
  const arrayOf = (cell) => arrays.get(cell) ?? panic("A list counter snapshot lost an array.");
  const story = {
    listCounters: new Map(snapshot.listCounters.map(([numId, cell]) => [numId, arrayOf(cell)])),
    abstractCounters: new Map(snapshot.abstractCounters.map(([abstractNumId, cell]) => [
      abstractNumId,
      arrayOf(cell)
    ])),
    startedLevels: new Set(snapshot.startedLevels)
  };
  Object.assign(counters, story);
};
var listCounterStep = (advance) => ({
  advanced: advance === null ? undefined : {
    numId: advance.numId,
    abstractNumId: advance.abstractNumId,
    level: advance.level,
    cell: counterCellOf(advance.counters),
    values: [...advance.counters]
  }
});
var replayListCounterStep = (counters, step) => {
  const advanced = step.advanced;
  if (advanced === undefined)
    return null;
  const { numId, abstractNumId, level, cell, values } = advanced;
  const listBefore = counters.listCounters.get(numId);
  const abstractBefore = abstractNumId === null ? undefined : counters.abstractCounters.get(abstractNumId);
  const array = [abstractBefore, listBefore].find((bound) => bound !== undefined && counterCellOf(bound) === cell) ?? cellArray(cell, values);
  for (let index = 0;index < values.length; index += 1)
    array[index] = values[index] ?? Number.NaN;
  counters.listCounters.set(numId, array);
  if (abstractNumId !== null)
    counters.abstractCounters.set(abstractNumId, array);
  counters.startedLevels.add(startedLevelKey(numId, level));
  return {
    numId,
    abstractNumId,
    level,
    counters: array,
    listBefore,
    abstractBefore
  };
};
var computeListMarker = (paragraph, {
  numbering,
  listCounters,
  abstractCounters,
  startedLevels
}) => {
  const listRendering = paragraph.listRendering;
  if (!listRendering || !numbering || holdsOnlySectionMark(paragraph)) {
    return null;
  }
  const { numId, level } = listRendering;
  if (!isNumberingReference(numId)) {
    return null;
  }
  const listBefore = listCounters.get(numId);
  const abstractNumId = numbering.getAbstractNumId(numId);
  const abstractBefore = abstractNumId === null ? undefined : abstractCounters.get(abstractNumId);
  const counters = abstractBefore ?? listBefore ?? cellArray(numId, UNSET_COUNTERS);
  listCounters.set(numId, counters);
  const startedKey = startedLevelKey(numId, level);
  const startsLevel = !startedLevels.has(startedKey);
  startedLevels.add(startedKey);
  if (startsLevel && listRendering.startOverride !== undefined) {
    counters[level] = listRendering.startOverride - 1;
  }
  if (abstractNumId !== null) {
    for (let i = 0;i < level; i += 1) {
      if (Number.isNaN(counters[i])) {
        counters[i] = numbering.getLevel(numId, i)?.start ?? 1;
      }
    }
  }
  if (Number.isNaN(counters[level])) {
    counters[level] = (numbering.getLevel(numId, level)?.start ?? 1) - 1;
  }
  counters[level] = (counters[level] ?? 0) + 1;
  for (let i = level + 1;i < counters.length; i += 1) {
    counters[i] = Number.NaN;
  }
  const childAdvances = listRendering.implicitChildLevelAdvances ?? 0;
  if (childAdvances > 0 && level + 1 < counters.length) {
    const childCounter = counters[level + 1];
    counters[level + 1] = (childCounter === undefined || Number.isNaN(childCounter) ? 0 : childCounter) + childAdvances;
  }
  if (abstractNumId !== null) {
    abstractCounters.set(abstractNumId, counters);
  }
  const advance = {
    numId,
    abstractNumId,
    level,
    counters,
    listBefore,
    abstractBefore
  };
  const pattern = listRendering.marker;
  if (listRendering.isBullet) {
    listRendering.marker = convertBulletToUnicode(pattern || "", bulletMarkerFontName(listRendering.markerFormatting));
    return advance;
  }
  const currentLevelInfo = numbering.getLevel(numId, level);
  listRendering.marker = resolveListTemplate({
    template: pattern,
    counters,
    levelFormats: listRendering.levelNumFmts ?? counters.map((_counter, ilvl) => numbering.getLevel(numId, ilvl)?.numFmt),
    forceDecimal: currentLevelInfo?.isLgl === true || listRendering.isLegal === true
  });
  return advance;
};
export {
  computeListMarker,
  counterCellOf,
  listCounterStep,
  replayListCounterStep,
  restoreListCounters,
  snapshotListCounters,
  startedLevelKey
};
