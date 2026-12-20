// src/prosemirror/listRendering.ts
import {
  paragraphNumberingLevel,
  paragraphNumberingReferenceId,
  sameStatedParagraphNumbering
} from "../docx/numberingReference.js";
import {
  CLEARED_LIST_RENDERING_ATTRS,
  LIST_RENDERING_ATTR_KEYS
} from "./listMarker.js";
import {
  effectiveParagraphNumbering,
  paragraphNumberingSourcesFromBoundary
} from "./numberingAttr.js";
import { listAttrsFromNumbering } from "./styles/resolvedStyleAttrs.js";
var CONTENT_DERIVED_LIST_RENDERING_ATTRS = new Set([
  "listImplicitChildLevelAdvances",
  "listMarkerSecondSlotOffsetTwips"
]);
var recordsListRendering = (record) => LIST_RENDERING_ATTR_KEYS.some((key) => Object.hasOwn(record, key));
var listRenderingFor = (numPr, numbering) => {
  const numId = paragraphNumberingReferenceId(numPr ?? undefined);
  const rendering = numId === undefined ? CLEARED_LIST_RENDERING_ATTRS : listAttrsFromNumbering({ numId, ilvl: paragraphNumberingLevel(numPr ?? undefined) ?? 0 }, numbering);
  const attrs = {};
  for (const key of LIST_RENDERING_ATTR_KEYS) {
    attrs[key] = rendering[key] ?? null;
  }
  return attrs;
};
var rejectedListRenderingPatch = ({
  current,
  previousFormatting,
  numbering,
  restoredNumbering
}) => {
  const record = previousFormatting ?? {};
  if (recordsListRendering(record)) {
    const patch = {};
    for (const key of LIST_RENDERING_ATTR_KEYS)
      patch[key] = record[key] ?? null;
    return patch;
  }
  const restored = restoredNumbering ?? undefined;
  const sameEffectiveNumbering = sameStatedParagraphNumbering(restored, effectiveParagraphNumbering(paragraphNumberingSourcesFromBoundary({
    numPr: current.numPr,
    numPrFromStyle: current.numPrFromStyle
  })));
  if (!sameEffectiveNumbering)
    return listRenderingFor(restored, numbering);
  const expected = listRenderingFor(restored, numbering);
  const patch = {};
  for (const key of LIST_RENDERING_ATTR_KEYS) {
    if (CONTENT_DERIVED_LIST_RENDERING_ATTRS.has(key))
      continue;
    const currentValue = current[key] ?? null;
    const expectedValue = expected[key] ?? null;
    if (JSON.stringify(currentValue) !== JSON.stringify(expectedValue)) {
      patch[key] = expectedValue;
    }
  }
  return Object.keys(patch).length === 0 ? {} : patch;
};
export {
  listRenderingFor,
  recordsListRendering,
  rejectedListRenderingPatch
};
