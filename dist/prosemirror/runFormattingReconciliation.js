// src/prosemirror/runFormattingReconciliation.ts
import { Mark } from "prosemirror-model";
import { mergeTextFormatting } from "../utils/textFormattingMerge.js";
import {
  expectCharacterStyleMarkAttrs,
  expectRunIdentityMarkAttrs
} from "./attrs/index.js";
import { textFormattingToMarks } from "./extensions/marks/markUtils.js";
import { marksToTextFormatting } from "./runFormattingFromMarks.js";
import { RUN_FORMATTING_MARK_NAMES } from "./runFormattingMarkNames.js";
import { RUN_IDENTITY_MARK_NAME } from "./runIdentity.js";
import {
  hasDirectRunFormatting,
  paragraphFormattingForRun,
  resolveEffectiveRunStyleFormatting
} from "./runStyleFormatting.js";
var readAuthoredRunFormatting = ({
  context,
  marks,
  styleResolver
}) => marksToTextFormatting(marks, {
  baseParagraphFormatting: context.baseParagraphFormatting,
  inheritedFormatting: context.paragraphFormatting,
  ...styleResolver !== undefined ? { styleResolver } : {}
});
var readAuthoredRunPropertySnapshot = (options) => {
  const formatting = readAuthoredRunFormatting(options);
  if (Object.keys(formatting).length > 0)
    return formatting;
  const identity = options.marks.find(({ type }) => type.name === RUN_IDENTITY_MARK_NAME);
  return identity && expectRunIdentityMarkAttrs(identity).emptyFormatting ? formatting : undefined;
};
var reconcileRunFormattingMarks = ({
  authoredFormatting,
  context,
  node,
  styleResolver
}) => {
  const { marks } = node;
  const currentCharacterStyle = marks.find(({ type }) => type.name === "characterStyle");
  const currentCharacterStyleAttrs = currentCharacterStyle ? expectCharacterStyleMarkAttrs(currentCharacterStyle) : undefined;
  const characterStyleType = node.type.schema.marks["characterStyle"];
  const characterStyle = authoredFormatting.styleId !== undefined && characterStyleType ? characterStyleType.create(currentCharacterStyleAttrs?.styleId === authoredFormatting.styleId ? currentCharacterStyleAttrs : { styleId: authoredFormatting.styleId }) : undefined;
  const directCarrierType = node.type.schema.marks["runFormattingOverride"];
  const styleResolutionMarks = [
    ...hasDirectRunFormatting(authoredFormatting) && directCarrierType ? [directCarrierType.create()] : [],
    ...characterStyle ? [characterStyle] : []
  ];
  const paragraphFormatting = paragraphFormattingForRun({
    marks: styleResolutionMarks,
    context
  });
  const inheritedFormatting = resolveEffectiveRunStyleFormatting({
    marks: styleResolutionMarks,
    paragraphFormatting,
    ...styleResolver !== undefined ? { styleResolver } : {}
  });
  const effectiveFormatting = mergeTextFormatting(inheritedFormatting, authoredFormatting);
  const formattingMarks = textFormattingToMarks(effectiveFormatting, node.type.schema, {
    overrideFormatting: authoredFormatting,
    directFormatting: authoredFormatting,
    authoredCarrier: "preserve"
  });
  return Mark.setFrom([
    ...marks.filter(({ type }) => !RUN_FORMATTING_MARK_NAMES.has(type.name)),
    ...formattingMarks,
    ...characterStyle ? [characterStyle] : []
  ]);
};
export {
  readAuthoredRunFormatting,
  readAuthoredRunPropertySnapshot,
  reconcileRunFormattingMarks
};
