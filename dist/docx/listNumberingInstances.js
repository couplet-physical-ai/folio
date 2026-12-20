// src/docx/listNumberingInstances.ts
import {
  isNumberingReference,
  NUMBER_FORMATS,
  resolveNumberingLevel
} from "@stll/docx-core/model";
import {
  createNumberingIdAllocator,
  mintNumberingId,
  numberingNumIdsTaken
} from "./numberingIds.js";
import { numberingLevelUsesBulletMarker } from "./numberingParser.js";
var LIST_KINDS = ["bullet", "numbered"];
var INDENT_STEP_TWIPS = 720;
var HANGING_TWIPS = 360;
var ROMAN_HANGING_TWIPS = 180;
var LEVEL_COUNT = 9;
var levelIndent = (ilvl, hanging) => ({
  indentLeft: INDENT_STEP_TWIPS * (ilvl + 1),
  indentFirstLine: -hanging,
  hangingIndent: true
});
var NUMBERED_CYCLE = [
  { numFmt: "decimal", lvlJc: "left", hanging: HANGING_TWIPS },
  { numFmt: "lowerLetter", lvlJc: "left", hanging: HANGING_TWIPS },
  { numFmt: "lowerRoman", lvlJc: "right", hanging: ROMAN_HANGING_TWIPS }
];
var BULLET_CYCLE = [
  { text: "•", font: null },
  { text: "o", font: "Courier New" },
  { text: "▪", font: null }
];
var cycleEntry = (cycle, ilvl) => cycle.at(ilvl % cycle.length) ?? cycle[0];
var numberedLevel = (ilvl) => {
  const { numFmt, lvlJc, hanging } = cycleEntry(NUMBERED_CYCLE, ilvl);
  return {
    ilvl,
    start: 1,
    numFmt,
    lvlText: `%${ilvl + 1}.`,
    lvlJc,
    pPr: levelIndent(ilvl, hanging)
  };
};
var bulletLevel = (ilvl) => {
  const { text, font } = cycleEntry(BULLET_CYCLE, ilvl);
  return {
    ilvl,
    start: 1,
    numFmt: "bullet",
    lvlText: text,
    lvlJc: "left",
    pPr: levelIndent(ilvl, HANGING_TWIPS),
    ...font === null ? {} : { rPr: { fontFamily: { ascii: font, hAnsi: font } } }
  };
};
var templateLevel = (kind, ilvl) => kind === "bullet" ? bulletLevel(ilvl) : numberedLevel(ilvl);
var numberFormatKind = (numFmt) => numberingLevelUsesBulletMarker({ numFmt }) ? "bullet" : "numbered";
var withLevelFormat = (template, format) => ({
  ...template,
  ...format.numFmt === undefined ? {} : { numFmt: format.numFmt },
  ...format.lvlText === undefined ? {} : { lvlText: format.lvlText }
});
var mintAbstractNumbering = ({
  abstractNumId,
  kind,
  format,
  level = 0
}) => ({
  abstractNumId,
  multiLevelType: "hybridMultilevel",
  levels: Array.from({ length: LEVEL_COUNT }, (_, ilvl) => {
    if (format === undefined || ilvl !== level)
      return templateLevel(kind, ilvl);
    const levelKind = format.numFmt === undefined ? kind : numberFormatKind(format.numFmt);
    return withLevelFormat(templateLevel(levelKind, ilvl), format);
  })
});
var EMPTY_DEFINITIONS = { abstractNums: [], nums: [] };
var nextNumId = (definitions, elsewhere) => mintNumberingId({
  kind: "num",
  existingIds: [...numberingNumIdsTaken(definitions), ...elsewhere.numIds]
});
var nextAbstractNumId = (definitions, elsewhere) => mintNumberingId({
  kind: "abstract",
  existingIds: [
    ...(definitions?.abstractNums ?? []).map(({ abstractNumId }) => abstractNumId),
    ...elsewhere.abstractNumIds
  ]
});
var mintListInstance = (definitions, { kind, format, start, level = 0 }, elsewhere) => {
  const current = definitions ?? EMPTY_DEFINITIONS;
  const numId = nextNumId(current, elsewhere);
  const abstractNumId = nextAbstractNumId(current, elsewhere);
  const levelOverrides = start === undefined || start === 1 ? undefined : [{ ilvl: level, startOverride: start }];
  const instance = {
    numId,
    abstractNumId,
    ...levelOverrides ? { levelOverrides } : {}
  };
  return {
    numId,
    definitions: {
      ...current,
      abstractNums: [
        ...current.abstractNums,
        mintAbstractNumbering({ abstractNumId, kind, format, level })
      ],
      nums: [...current.nums, instance]
    }
  };
};
var cloneListInstanceWithFormat = (definitions, {
  sourceNumId,
  level,
  numFmt,
  lvlText,
  start
}, elsewhere) => {
  if (!isNumberingReference(sourceNumId) || definitions == null)
    return;
  const source = definitions.nums.find(({ numId }) => numId === sourceNumId);
  if (!source)
    return;
  const abstract = definitions.abstractNums.find(({ abstractNumId }) => abstractNumId === source.abstractNumId);
  if (abstract === undefined)
    return;
  const resolution = resolveNumberingLevel(definitions, sourceNumId, level);
  if (resolution.kind !== "level")
    return;
  const numId = nextNumId(definitions, elsewhere);
  const abstractNumId = nextAbstractNumId(definitions, elsewhere);
  const levelOverrides = [...source.levelOverrides ?? []];
  const index = levelOverrides.findIndex(({ ilvl }) => ilvl === level);
  const current = index < 0 ? undefined : levelOverrides.at(index);
  const updated = withLevelFormat(current?.lvl ?? resolution.level, {
    numFmt,
    lvlText
  });
  if (lvlText !== undefined)
    delete updated.lvlTextNull;
  const override = {
    ...current,
    ilvl: level,
    ...start === undefined ? {} : { startOverride: start },
    lvl: updated
  };
  if (index < 0)
    levelOverrides.push(override);
  else
    levelOverrides[index] = override;
  return {
    numId,
    definitions: {
      ...definitions,
      abstractNums: [
        ...definitions.abstractNums,
        { ...abstract, abstractNumId }
      ],
      nums: [
        ...definitions.nums,
        { ...source, numId, abstractNumId, levelOverrides }
      ]
    }
  };
};
var restartListInstance = (definitions, { abstractNumId, ilvl, start }, elsewhere) => {
  const current = definitions ?? EMPTY_DEFINITIONS;
  const numId = nextNumId(current, elsewhere);
  const instance = {
    numId,
    abstractNumId,
    levelOverrides: [{ ilvl, startOverride: start }]
  };
  return {
    numId,
    definitions: { ...current, nums: [...current.nums, instance] }
  };
};
var NUMBER_FORMAT_SET = new Set(NUMBER_FORMATS);
var isNumberFormat = (format) => format !== undefined && NUMBER_FORMAT_SET.has(format);
var rebuildAbstract = (abstractNumId, references) => {
  const active = new Map(references.map(({ ilvl, rendering }) => [ilvl, rendering]));
  const declared = references.find(({ rendering }) => rendering.levelNumFmts)?.rendering.levelNumFmts;
  const fallbackKind = references.some(({ rendering }) => rendering.isBullet) ? "bullet" : "numbered";
  return {
    abstractNumId,
    multiLevelType: "hybridMultilevel",
    levels: Array.from({ length: LEVEL_COUNT }, (_, ilvl) => {
      const rendering = active.get(ilvl);
      const format = rendering?.numFmt ?? declared?.at(ilvl);
      const kind = isNumberFormat(format) ? numberFormatKind(format) : fallbackKind;
      return withLevelFormat(templateLevel(kind, ilvl), {
        numFmt: isNumberFormat(format) ? format : undefined,
        lvlText: rendering?.markerTemplate
      });
    })
  };
};
var startOverridesOf = (references) => {
  const byLevel = new Map;
  for (const { ilvl, rendering } of references) {
    if (rendering.startOverride !== undefined && !byLevel.has(ilvl)) {
      byLevel.set(ilvl, rendering.startOverride);
    }
  }
  return [...byLevel.entries()].toSorted(([left], [right]) => left - right).map(([ilvl, startOverride]) => ({ ilvl, startOverride }));
};
var completeListNumbering = (definitions, references) => {
  const definedNums = new Set((definitions?.nums ?? []).map(({ numId }) => numId));
  const missing = new Map;
  for (const reference of references) {
    if (definedNums.has(reference.numId)) {
      continue;
    }
    const group = missing.get(reference.numId);
    if (group) {
      group.push(reference);
    } else {
      missing.set(reference.numId, [reference]);
    }
  }
  if (missing.size === 0) {
    return definitions;
  }
  const current = definitions ?? EMPTY_DEFINITIONS;
  const abstractIds = new Set(current.abstractNums.map(({ abstractNumId }) => abstractNumId));
  const statedAbstractIds = [...missing.values()].flatMap((group) => group.flatMap(({ rendering }) => rendering.abstractNumId === undefined ? [] : [rendering.abstractNumId]));
  const missingAbstractIds = createNumberingIdAllocator("abstract", [
    ...abstractIds,
    ...statedAbstractIds
  ]);
  const abstractNums = [];
  const nums = [];
  for (const [numId, group] of missing) {
    const abstractNumId = group.find(({ rendering }) => rendering.abstractNumId !== undefined)?.rendering.abstractNumId ?? missingAbstractIds.next();
    if (!abstractIds.has(abstractNumId)) {
      abstractIds.add(abstractNumId);
      abstractNums.push(rebuildAbstract(abstractNumId, group));
    }
    const levelOverrides = startOverridesOf(group);
    nums.push({
      numId,
      abstractNumId,
      ...levelOverrides.length > 0 ? { levelOverrides } : {}
    });
  }
  return {
    ...current,
    abstractNums: [...current.abstractNums, ...abstractNums],
    nums: [...current.nums, ...nums]
  };
};
export {
  LIST_KINDS,
  cloneListInstanceWithFormat,
  completeListNumbering,
  mintListInstance,
  restartListInstance
};
