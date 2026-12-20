// src/internal/compare/inline-presentation.ts
import { panic } from "better-result";
var NO_PRESENTATION_DIFFERENCE = /* @__PURE__ */ Symbol("no-inline-presentation-difference");
var HEX_COLOR = /^#?(?:[0-9A-Fa-f]{3}|[0-9A-Fa-f]{6}|[0-9A-Fa-f]{8})$/u;
var normalizeInlinePresentationColor = (color) => HEX_COLOR.test(color) ? color.replace(/^#/u, "").toUpperCase() : color;
var INLINE_PRESENTATION_GRAMMAR = {
  boolean: ["bold", "italic", "underline", "strike"],
  string: ["fontFamily"],
  number: ["fontSizePt"],
  color: ["color"]
};
var INLINE_PRESENTATION_HOT_PATH_GRAMMAR = INLINE_PRESENTATION_GRAMMAR;
var CANONICAL_INLINE_PRESENTATION_PROPERTIES = Object.freeze([
  ...INLINE_PRESENTATION_GRAMMAR.boolean,
  ...INLINE_PRESENTATION_GRAMMAR.string,
  ...INLINE_PRESENTATION_GRAMMAR.number,
  ...INLINE_PRESENTATION_GRAMMAR.color
]);
var canonicalColor = (value) => value === null || value === undefined ? value : normalizeInlinePresentationColor(value);
var writeCanonicalInlinePresentationDifferences = (base, revised, patch, presentationBasis = "full") => {
  let changed = false;
  const baseDirect = base?.directFormatting ?? {};
  const revisedDirect = revised?.directFormatting ?? {};
  for (const property of INLINE_PRESENTATION_HOT_PATH_GRAMMAR.boolean) {
    const baseAuthored = baseDirect[property];
    const revisedAuthored = revisedDirect[property];
    const baseEffective = base?.[property] === true;
    const revisedEffective = revised?.[property] === true;
    let value;
    if (baseAuthored !== revisedAuthored) {
      value = revisedAuthored ?? null;
    } else if (presentationBasis === "authored" || baseEffective === revisedEffective) {
      value = NO_PRESENTATION_DIFFERENCE;
    } else {
      value = revisedEffective;
    }
    if (value !== NO_PRESENTATION_DIFFERENCE) {
      changed = true;
      if (patch !== null)
        patch[property] = value;
    }
  }
  const stringProperty = INLINE_PRESENTATION_HOT_PATH_GRAMMAR.string[0];
  let stringValue;
  if (baseDirect[stringProperty] !== revisedDirect[stringProperty]) {
    stringValue = revisedDirect[stringProperty] ?? null;
  } else if (presentationBasis === "authored" || base?.[stringProperty] === revised?.[stringProperty]) {
    stringValue = NO_PRESENTATION_DIFFERENCE;
  } else {
    stringValue = revised?.[stringProperty] ?? null;
  }
  if (stringValue !== NO_PRESENTATION_DIFFERENCE) {
    changed = true;
    if (patch !== null)
      patch[stringProperty] = stringValue;
  }
  const numberProperty = INLINE_PRESENTATION_HOT_PATH_GRAMMAR.number[0];
  let numberValue;
  if (baseDirect[numberProperty] !== revisedDirect[numberProperty]) {
    numberValue = revisedDirect[numberProperty] ?? null;
  } else if (presentationBasis === "authored" || base?.[numberProperty] === revised?.[numberProperty]) {
    numberValue = NO_PRESENTATION_DIFFERENCE;
  } else {
    numberValue = revised?.[numberProperty] ?? null;
  }
  if (numberValue !== NO_PRESENTATION_DIFFERENCE) {
    changed = true;
    if (patch !== null)
      patch[numberProperty] = numberValue;
  }
  const colorProperty = INLINE_PRESENTATION_HOT_PATH_GRAMMAR.color[0];
  const baseAuthoredColor = canonicalColor(baseDirect[colorProperty]);
  const revisedAuthoredColor = canonicalColor(revisedDirect[colorProperty]);
  const baseEffectiveColor = canonicalColor(base?.[colorProperty]);
  const revisedEffectiveColor = canonicalColor(revised?.[colorProperty]);
  let color;
  if (baseAuthoredColor !== revisedAuthoredColor) {
    color = revisedAuthoredColor ?? null;
  } else if (presentationBasis === "authored" || baseEffectiveColor === revisedEffectiveColor) {
    color = NO_PRESENTATION_DIFFERENCE;
  } else {
    color = revisedEffectiveColor ?? null;
  }
  if (color !== NO_PRESENTATION_DIFFERENCE) {
    changed = true;
    if (patch !== null)
      patch[colorProperty] = color;
  }
  return changed;
};
var canonicalInlinePresentationsEqual = (base, revised) => !writeCanonicalInlinePresentationDifferences(base, revised, null);
var changedCanonicalInlinePresentation = (base, revised, presentationBasis) => {
  const patch = {};
  return writeCanonicalInlinePresentationDifferences(base, revised, patch, presentationBasis) ? patch : null;
};
var sameCanonicalInlinePresentationPatch = (left, right) => {
  for (const property of INLINE_PRESENTATION_GRAMMAR.boolean) {
    if (left[property] !== right[property])
      return false;
  }
  for (const property of INLINE_PRESENTATION_GRAMMAR.string) {
    if (left[property] !== right[property])
      return false;
  }
  for (const property of INLINE_PRESENTATION_GRAMMAR.number) {
    if (left[property] !== right[property])
      return false;
  }
  for (const property of INLINE_PRESENTATION_GRAMMAR.color) {
    if (left[property] !== right[property])
      return false;
  }
  return true;
};
var visitAlignedRunRanges = (options) => {
  const { baseBlock, revisedBlock } = options;
  if (baseBlock.text !== revisedBlock.text) {
    return "unalignable";
  }
  const baseRuns = baseBlock.previewRuns ?? [{ text: baseBlock.text }];
  const revisedRuns = revisedBlock.previewRuns ?? [{ text: revisedBlock.text }];
  let baseRunIndex = 0;
  let revisedRunIndex = 0;
  let baseRunOffset = 0;
  let revisedRunOffset = 0;
  let baseBlockOffset = 0;
  let revisedBlockOffset = 0;
  let exceededBudget = false;
  while (true) {
    let baseRunText = baseRuns[baseRunIndex]?.text;
    while (baseRunText !== undefined && baseRunOffset === baseRunText.length) {
      baseRunIndex++;
      baseRunOffset = 0;
      baseRunText = baseRuns[baseRunIndex]?.text;
    }
    let revisedRunText = revisedRuns[revisedRunIndex]?.text;
    while (revisedRunText !== undefined && revisedRunOffset === revisedRunText.length) {
      revisedRunIndex++;
      revisedRunOffset = 0;
      revisedRunText = revisedRuns[revisedRunIndex]?.text;
    }
    if (baseRunIndex === baseRuns.length || revisedRunIndex === revisedRuns.length) {
      const fullyConsumed = baseRunIndex === baseRuns.length && revisedRunIndex === revisedRuns.length && baseBlockOffset === baseBlock.text.length && revisedBlockOffset === revisedBlock.text.length;
      if (!fullyConsumed)
        return "unalignable";
      if (exceededBudget)
        return "budget-exceeded";
      return "complete";
    }
    if (baseRunText === undefined || revisedRunText === undefined) {
      return "unalignable";
    }
    if (baseRunOffset === 0 && !baseBlock.text.startsWith(baseRunText, baseBlockOffset) || revisedRunOffset === 0 && !revisedBlock.text.startsWith(revisedRunText, revisedBlockOffset)) {
      return "unalignable";
    }
    const length = Math.min(baseRunText.length - baseRunOffset, revisedRunText.length - revisedRunOffset);
    const baseRun = baseRuns[baseRunIndex];
    const revisedRun = revisedRuns[revisedRunIndex];
    if (options.type === "equivalence") {
      if (!canonicalInlinePresentationsEqual(baseRun, revisedRun)) {
        return "stopped";
      }
    } else if (!exceededBudget) {
      const formatting = changedCanonicalInlinePresentation(baseRun, revisedRun, options.presentationBasis);
      if (formatting !== null) {
        const previous = options.segments.at(-1);
        if (previous && previous.endOffset === baseBlockOffset && sameCanonicalInlinePresentationPatch(previous.formatting, formatting)) {
          previous.endOffset += length;
        } else if (options.segments.length >= options.maxSegments) {
          exceededBudget = true;
        } else {
          options.segments.push({
            startOffset: baseBlockOffset,
            endOffset: baseBlockOffset + length,
            formatting
          });
        }
      }
    }
    baseRunOffset += length;
    revisedRunOffset += length;
    baseBlockOffset += length;
    revisedBlockOffset += length;
  }
};
var hasAlignedRunStream = (block) => {
  if (block.previewRuns === undefined)
    return true;
  let offset = 0;
  for (const run of block.previewRuns) {
    if (!block.text.startsWith(run.text, offset))
      return false;
    offset += run.text.length;
  }
  return offset === block.text.length;
};
var canonicalInlinePresentationSegments = ({
  baseBlock,
  revisedBlock,
  maxSegments,
  presentationBasis = "full"
}) => {
  const segments = [];
  const result = visitAlignedRunRanges({
    type: "segments",
    baseBlock,
    revisedBlock,
    maxSegments,
    segments,
    presentationBasis
  });
  switch (result) {
    case "complete":
      return { status: "compared", segments };
    case "budget-exceeded":
      return { status: "budget-exceeded", maximum: maxSegments };
    case "unalignable": {
      const baseAligned = hasAlignedRunStream(baseBlock);
      const revisedAligned = hasAlignedRunStream(revisedBlock);
      if (baseAligned === revisedAligned)
        return { status: "unalignable", side: "both" };
      if (baseAligned)
        return { status: "unalignable", side: "revised" };
      return { status: "unalignable", side: "base" };
    }
    case "stopped":
      return panic("A segment traversal cannot stop at a presentation difference");
    default: {
      const exhaustive = result;
      return exhaustive;
    }
  }
};
var sameCanonicalInlinePresentation = (baseBlock, revisedBlock) => {
  const result = visitAlignedRunRanges({
    type: "equivalence",
    baseBlock,
    revisedBlock
  });
  return result === "complete";
};
export {
  CANONICAL_INLINE_PRESENTATION_PROPERTIES,
  canonicalInlinePresentationSegments,
  sameCanonicalInlinePresentation
};
