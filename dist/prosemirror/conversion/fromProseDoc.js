// src/prosemirror/conversion/fromProseDoc.ts
import { panic, TaggedError } from "better-result";
import { Fragment } from "prosemirror-model";
import {
  DRAWING_RAW_XML_MODES,
  finalizeParagraphFormatting,
  relationshipIdOf,
  setDocumentBodyComments
} from "@stll/docx-core/model";
import {
  registerStatedParagraphFormatting,
  survivingComments
} from "@stll/docx-core/ops";
import { joinBookmarkRangesAcrossParagraphs } from "../../docx/bookmarkRangeJoin.js";
import { removeCommentMarkers } from "../../docx/commentAnchorIndex.js";
import { joinCommentRangesAcrossParagraphs } from "../../docx/commentRangeJoin.js";
import { completeCommentReferences } from "../../docx/commentReferenceCompletion.js";
import { buildSections } from "../../docx/documentParser.js";
import { copyLiftedTextBoxes } from "../../docx/drawingGroupChildren.js";
import { normalizeFoldedListNumbers } from "../../docx/foldedListNumberFields.js";
import { getDocumentSourceStyles } from "../../docx/headerFooterVerbatim.js";
import {
  EDITED_PREVIEW_FINGERPRINT,
  imageRawXmlFingerprint
} from "../../docx/imageRawXml.js";
import {
  isHyperlinkContent,
  isInlineSdtContent,
  isSimpleFieldReadContent
} from "../../docx/inlineWrapperContent.js";
import { linkMergePropertyChanges } from "../../docx/mergePropertyChangeLinks.js";
import {
  paragraphNumberingReferenceId,
  sameStatedParagraphNumbering
} from "../../docx/numberingReference.js";
import {
  assignParagraphIndentationProjection,
  copyDocumentParagraphPropertySourceContract,
  copyDocumentParagraphPropertySources,
  copyParagraphPropertyCapture,
  copyParagraphPropertySource,
  decodeTableCellParagraphSourcePayload,
  getDocumentParagraphPropertySourceContract,
  getParagraphPropertySource,
  getParagraphPropertySourceCandidate,
  getParagraphPropertySourceToken,
  getParagraphPropertySourceTransferId,
  getProseDocumentParagraphPropertySourceContract,
  getProseParagraphPropertySourceToken,
  inspectParagraphSourceIdentity,
  isParagraphPropertySourceToken,
  linkParagraphPropertySourceCandidate,
  paragraphFormattingWithAuthoredIndentation,
  paragraphPropertySourceTokenMatchesContract,
  ParagraphPropertySourceValidationError,
  PROSE_PARAGRAPH_SOURCE_CONTRACT_ATTR,
  recreateProseNodeWithParagraphPropertySource,
  restoreTableCellsWithParagraphPropertySources,
  visitDocumentStoryParagraphs,
  visitTableCellParagraphPropertySourceBindings
} from "../../docx/paragraphPropertySource.js";
import {
  BLOCK_TREE_DESCENT,
  visitBlockTreeRecords,
  visitDocxParagraphs
} from "../../docx/paragraphTraversal.js";
import { refingerprintShapeAlternateContent } from "../../docx/shapeAlternateContent.js";
import { DATE_UTC_ATTRIBUTE } from "../../docx/trackedChangeInfo.js";
import { copiedWrapPolygon } from "../../docx/wrapPolygon.js";
import { expectNoteMarkerAttrs } from "../../internal/noteMarkerAttrs.js";
import {
  isStyleSourcedParagraphNumbering,
  modelParagraphFormattingEmission
} from "../../internal/paragraphFormattingSerialization.js";
import { recordDocumentBuilt } from "../../layout-engine/layoutInstrumentation.js";
import { createStyleEngine } from "../../style-engine/index.js";
import {
  normalizeShapeTextAnchor,
  presetDashForOutlineAttr
} from "../../types/documentEnumValues.js";
import { writableCopy } from "../../types/documentModel.js";
import { presetDashForCssBorderStyle } from "../../utils/borderCss.js";
import { canonicalJson } from "../../utils/canonicalJson.js";
import { getFindParagraphText } from "../../utils/findReplace.js";
import { mergeTextFormatting } from "../../utils/textFormattingMerge.js";
import { emuToPixels, emuToStrokePixels, pixelsToEmu } from "../../utils/units.js";
import {
  editedAlternateContent,
  unchangedAlternateContentXml
} from "../alternateContentAttrs.js";
import {
  expectBlockCustomXmlAttrs,
  expectBlockSdtAttrs,
  expectCharacterStyleMarkAttrs,
  expectCommentMarkAttrs,
  expectFieldAttrs,
  expectFootnoteRefMarkAttrs,
  expectHardBreakAttrs,
  expectHyperlinkMarkAttrs,
  expectImageAttrs,
  expectInlineWrapperMarkAttrs,
  expectMathAttrs,
  expectPageBreakRunAttrs,
  expectParagraphAttrs,
  expectPreservedBlockAttrs,
  expectPreservedXmlAttrs,
  expectRunIdentityMarkAttrs,
  expectRunPropertyChangeMarkAttrs,
  expectSdtAttrs,
  expectShapeAttrs,
  expectSymbolAttrs,
  expectTabAttrs,
  expectTableAttrs,
  expectTableCellAttrs,
  expectTableRowAttrs,
  expectTextBoxAttrs,
  expectTrackedChangeMarkAttrs
} from "../attrs/index.js";
import { readAuthoredTransform } from "../authoredTransformAttrs.js";
import {
  autospacingMatchesBase,
  hasAutospacingBaseSide
} from "../autospacingBase.js";
import {
  bookmarkMarkerFromAttrs,
  expectBookmarkBoundaryAttrs
} from "../bookmarkBoundaryAttrs.js";
import {
  paragraphRejectAttrPatch,
  paragraphRejectOriginalFormatting,
  removeParagraphPropertyChanges
} from "../commands/propertyChangeScope.js";
import { trackedCommentBoundaryOwner } from "../commentBoundaryOwnership.js";
import { expectCommentRangeBoundaryAttrs } from "../commentRangeBoundaryAttrs.js";
import { expectCommentReferenceAttrs } from "../commentReferenceAttrs.js";
import { enclosingRevisionIds } from "../contentControlRevisions.js";
import { INLINE_WRAPPER_MARK_NAME } from "../extensions/marks/InlineWrapperExtension.js";
import { textFormattingToMarks } from "../extensions/marks/markUtils.js";
import { COMMENT_RANGE_BOUNDARY_NODE_NAME } from "../extensions/nodes/CommentRangeBoundaryExtension.js";
import { MOVE_RANGE_BOUNDARY_NODE_NAME } from "../extensions/nodes/MoveRangeBoundaryExtension.js";
import { RANGE_ANCHOR_NODE_NAME } from "../extensions/nodes/RangeAnchorExtension.js";
import { fieldCommentCoverage } from "../fieldRepresentation.js";
import {
  inlineWrapperMember,
  inlineWrapperStackKey
} from "../inlineWrapperStack.js";
import { completeNumberingForDoc } from "../listInstanceReferences.js";
import {
  hasListRendering,
  LIST_RENDERING_ATTR_KEYS,
  listRenderingFromAttrs as listRenderingFieldsFromAttrs
} from "../listRenderingAttrs.js";
import { expectMoveRangeBoundaryAttrs } from "../moveRangeBoundaryAttrs.js";
import {
  assertNoteReferenceOccurrences,
  coalesceNoteReferenceOccurrences
} from "../noteReferenceOccurrences.js";
import { resolveNumberedRefFields } from "../numberedRefFields.js";
import {
  effectiveParagraphNumbering,
  paragraphNumberingSourcesFromBoundary
} from "../numberingAttr.js";
import { directParagraphAlignment } from "../paragraphAlignment.js";
import { directionToAuthoredBidi } from "../paragraphDirection.js";
import { paragraphIndentationFromFormatting } from "../paragraphIndentation.js";
import { directParagraphSpacing } from "../paragraphSpacing.js";
import { expectRangeAnchorAttrs } from "../rangeAnchorAttrs.js";
import { rowGridOmissions } from "../rowGridOmissions.js";
import {
  marksToTextFormatting,
  sameFormattingValue
} from "../runFormattingFromMarks.js";
import { marksToTextFormatting as marksToTextFormatting2 } from "../runFormattingFromMarks.js";
import { RUN_FORMATTING_MARK_NAMES } from "../runFormattingMarkNames.js";
import { RUN_IDENTITY_MARK_NAME } from "../runIdentity.js";
import {
  paragraphFormattingForRun,
  paragraphRunStyleContext,
  resolveEffectiveRunStyleFormatting,
  resolveParagraphInheritedRunFormatting
} from "../runStyleFormatting.js";
import { PRESERVED_XML_LEVELS } from "../schema/nodes.js";
import { parseShapeGeometryAdjustments } from "../shapeGeometryAdjustments.js";
import { expectTextBoxAnchorAttrs } from "../textBoxAnchorAttrs.js";
import { textBoxHostParagraph } from "../textBoxHostParagraph.js";
import {
  enclosingInsertionAncestors,
  inlineWrapperStackOf,
  trackedRevisionLayerOf
} from "../trackedRevisionPath.js";
import { assertValidProseMirrorDocument } from "../validation.js";
import {
  HYPHEN_ELEMENT_MARK_NAME,
  hyphenElementRunContent
} from "./hyphenTextCarriers.js";
import { hasSinkChildren } from "./preservedSinkCarriers.js";
import {
  decodeSdtListItems,
  sdtPropertiesFromAttrs,
  sdtPropertiesMatchAttrs
} from "./sdtAttrs.js";
function normalizeShapeOutlineDash(style) {
  const dash = presetDashForOutlineAttr(style);
  return dash === undefined || dash === "none" ? undefined : dash;
}
function imagePositionFromAttrs(attrs) {
  const horizontalPosition = attrs?.horizontal;
  const verticalPosition = attrs?.vertical;
  if (!horizontalPosition || !verticalPosition) {
    return;
  }
  const horizontal = {
    relativeTo: horizontalPosition.relativeTo || "column"
  };
  if (horizontalPosition.align) {
    horizontal.alignment = horizontalPosition.align;
  }
  if (horizontalPosition.posOffset !== undefined) {
    horizontal.posOffset = horizontalPosition.posOffset;
  }
  const vertical = {
    relativeTo: verticalPosition.relativeTo || "paragraph"
  };
  if (verticalPosition.align) {
    vertical.alignment = verticalPosition.align;
  }
  if (verticalPosition.posOffset !== undefined) {
    vertical.posOffset = verticalPosition.posOffset;
  }
  return { horizontal, vertical };
}
var emuFromPixels = (px, key, authored, project) => {
  const emu = authored?.[key];
  return emu !== undefined && project(emu) === px ? emu : pixelsToEmu(px);
};
var assignWrapDistances = (wrap, attrs) => {
  const authored = attrs._docxAuthoredEmu;
  if (attrs.distTop !== undefined) {
    wrap.distT = emuFromPixels(attrs.distTop, "distTop", authored, emuToPixels);
  }
  if (attrs.distBottom !== undefined) {
    wrap.distB = emuFromPixels(attrs.distBottom, "distBottom", authored, emuToPixels);
  }
  if (attrs.distLeft !== undefined) {
    wrap.distL = emuFromPixels(attrs.distLeft, "distLeft", authored, emuToPixels);
  }
  if (attrs.distRight !== undefined) {
    wrap.distR = emuFromPixels(attrs.distRight, "distRight", authored, emuToPixels);
  }
  const slots = copiedWrapDistanceSlots(attrs.wrapDistanceSlots);
  if (slots !== undefined) {
    wrap.distanceSlots = slots;
  }
  const extents = copiedEffectExtentSlots(attrs.wrapEffectExtentSlots);
  if (extents !== undefined) {
    wrap.effectExtentSlots = extents;
  }
  const polygon = copiedWrapPolygon(attrs.wrapPolygon);
  if (polygon !== undefined) {
    wrap.polygon = polygon;
  }
};
var copiedWrapDistanceSlots = (slots) => slots === undefined ? undefined : {
  ...slots.drawing === undefined ? {} : { drawing: { ...slots.drawing } },
  ...slots.wrapChild === undefined ? {} : { wrapChild: { ...slots.wrapChild } }
};
var copiedEffectExtentSlots = (slots) => slots === undefined ? undefined : {
  ...slots.drawing === undefined ? {} : { drawing: { ...slots.drawing } },
  ...slots.wrapChild === undefined ? {} : { wrapChild: { ...slots.wrapChild } }
};
function textBoxWrapFromAttrs(attrs) {
  const hasWrapData = attrs.wrapType !== undefined && attrs.wrapType !== "inline" || attrs.wrapText !== undefined || attrs.distTop !== undefined || attrs.distBottom !== undefined || attrs.distLeft !== undefined || attrs.distRight !== undefined;
  if (!hasWrapData) {
    return;
  }
  const wrap = { type: attrs.wrapType ?? "inline" };
  if (attrs.wrapText !== undefined) {
    wrap.wrapText = attrs.wrapText;
  }
  assignWrapDistances(wrap, attrs);
  return wrap;
}
var assignUniqueParagraph = (paragraphs, paraId, paragraph) => {
  const existing = paragraphs.get(paraId);
  if (!paragraphs.has(paraId) || existing === paragraph) {
    paragraphs.set(paraId, paragraph);
    return;
  }
  paragraphs.set(paraId, null);
};
var uniqueParagraphsById = (content, includeTransferIds = false) => {
  const paragraphs = new Map;
  visitDocxParagraphs({ documentBody: { content } }, (paragraph) => {
    const { paraId } = paragraph;
    if (paraId) {
      assignUniqueParagraph(paragraphs, paraId, paragraph);
    }
    const transferId = includeTransferIds ? getParagraphPropertySourceTransferId(paragraph) : undefined;
    if (transferId) {
      assignUniqueParagraph(paragraphs, transferId, paragraph);
    }
  });
  return paragraphs;
};
var restoreParagraphPropertySource = (paragraph, baseParagraph) => {
  copyParagraphPropertySource(paragraph, baseParagraph);
  const baseFormatting = baseParagraph.formatting;
  if (!baseFormatting) {
    return;
  }
  const hasIndentation = baseFormatting.indentLeft !== undefined || baseFormatting.indentRight !== undefined || baseFormatting.indentFirstLine !== undefined || baseFormatting.hangingIndent !== undefined;
  if (hasIndentation) {
    const authored = paragraphFormattingWithAuthoredIndentation(baseParagraph);
    const inheritedIndentation = authored?.indentLeft !== baseFormatting.indentLeft || authored?.indentRight !== baseFormatting.indentRight || authored?.indentFirstLine !== baseFormatting.indentFirstLine || authored?.hangingIndent !== baseFormatting.hangingIndent;
    if (inheritedIndentation && canonicalJson(modelParagraphFormattingEmission(paragraph.formatting)) === canonicalJson(modelParagraphFormattingEmission(authored))) {
      paragraph.formatting = { ...baseFormatting };
      return;
    }
  }
  const { numPr, numPrFromStyle } = baseFormatting;
  if (numPrFromStyle == null || numPr != null && numPr.kind !== "levelOnly") {
    return;
  }
  if (canonicalJson(modelParagraphFormattingEmission(paragraph.formatting)) !== canonicalJson(modelParagraphFormattingEmission(baseFormatting))) {
    return;
  }
  paragraph.formatting = {
    ...paragraph.formatting,
    ...numPr === undefined ? {} : { numPr },
    numPrFromStyle
  };
};
var restoreParagraphPropertySources = (content, baseContent, linkedTargets, linkedSources) => {
  const baseParagraphs = uniqueParagraphsById(baseContent, true);
  for (const [paraId, paragraph] of uniqueParagraphsById(content)) {
    const baseParagraph = baseParagraphs.get(paraId);
    if (!paragraph || !baseParagraph || linkedTargets.has(paragraph) || linkedSources.has(baseParagraph) || !getParagraphPropertySource(baseParagraph)) {
      continue;
    }
    restoreParagraphPropertySource(paragraph, baseParagraph);
  }
};
var sourceValidationError = (code, message) => new ParagraphPropertySourceValidationError({
  code,
  message
});
var validateParagraphPropertySourceTokens = (pmDoc, baseDocument, contract) => {
  const sourceParagraphs = copyDocumentParagraphPropertySources(baseDocument);
  if (!sourceParagraphs) {
    panic("A paragraph-property source contract lost its source registry");
  }
  const currentTokens = new Set;
  visitDocumentStoryParagraphs(baseDocument.package.document.content, (paragraph) => {
    const identity = inspectParagraphSourceIdentity(paragraph, baseDocument);
    switch (identity.type) {
      case "authored":
      case "capture-only":
        return;
      case "missing-token":
        throw sourceValidationError("invalid_token", "A source-bound paragraph is missing its paragraph-property token.");
      case "invalid":
        throw sourceValidationError("invalid_token", "The source paragraph identity is invalid.");
      case "durable":
        break;
      default: {
        const unhandled = identity;
        panic(`Unhandled paragraph source identity: ${String(unhandled)}`);
      }
    }
    const { token } = identity;
    if (!paragraphPropertySourceTokenMatchesContract(token, contract)) {
      throw sourceValidationError("invalid_token", "The source document contains an invalid paragraph-property token.");
    }
    if (!sourceParagraphs.has(token)) {
      throw sourceValidationError("unknown_token", "The source document contains an unknown paragraph-property token.");
    }
    if (currentTokens.has(token)) {
      throw sourceValidationError("duplicate_token", "The source document contains a duplicate paragraph-property token.");
    }
    currentTokens.add(token);
  });
  const seen = new Set;
  const validateToken = (token) => {
    if (token === null || token === undefined) {
      return;
    }
    if (!isParagraphPropertySourceToken(token)) {
      throw sourceValidationError("invalid_token", "A paragraph contains a malformed paragraph-property token.");
    }
    if (!paragraphPropertySourceTokenMatchesContract(token, contract)) {
      throw sourceValidationError("unknown_token", "A paragraph-property token belongs to a different source document.");
    }
    if (seen.has(token)) {
      throw sourceValidationError("duplicate_token", "A paragraph-property token is attached to more than one paragraph.");
    }
    if (!sourceParagraphs.has(token)) {
      throw sourceValidationError("unknown_token", "A paragraph-property token is not present in the source document.");
    }
    seen.add(token);
  };
  const validateTableCellBinding = (binding) => {
    switch (binding.type) {
      case "authored":
        return;
      case "source":
        validateToken(binding.token);
        return;
      default: {
        const exhaustiveBinding = binding;
        return exhaustiveBinding;
      }
    }
  };
  pmDoc.descendants((node) => {
    if (node.type.name === "tableCell" || node.type.name === "tableHeader") {
      const continuationCells = expectTableCellAttrs(node)._docxVMergeContinuationCells;
      if (continuationCells !== undefined && continuationCells !== null) {
        visitTableCellParagraphPropertySourceBindings(decodeTableCellParagraphSourcePayload(continuationCells), (binding) => validateTableCellBinding(binding));
      }
      return true;
    }
    if (node.type.name !== "paragraph") {
      return true;
    }
    validateToken(getProseParagraphPropertySourceToken(node));
    return false;
  });
  return sourceParagraphs;
};
var restoreParagraphPropertySourcesByToken = (content, baseParagraphs) => {
  visitDocumentStoryParagraphs(content, (paragraph) => {
    const token = getParagraphPropertySourceToken(paragraph);
    if (!token) {
      return;
    }
    const baseParagraph = baseParagraphs.get(token);
    if (!baseParagraph) {
      panic("Validated paragraph-property token lost its source owner");
    }
    restoreParagraphPropertySource(paragraph, baseParagraph);
  });
};
var restoreLinkedParagraphPropertySources = (content) => {
  const targetsBySource = new Map;
  const linkedTargets = new Set;
  visitDocxParagraphs({ documentBody: { content } }, (paragraph) => {
    const source = getParagraphPropertySourceCandidate(paragraph);
    if (!source) {
      return;
    }
    linkedTargets.add(paragraph);
    const targets = targetsBySource.get(source);
    if (targets) {
      targets.push(paragraph);
    } else {
      targetsBySource.set(source, [paragraph]);
    }
  });
  for (const [source, targets] of targetsBySource) {
    if (targets.length === 1) {
      const target = targets.at(0);
      if (target) {
        copyParagraphPropertyCapture(target, source);
      }
    }
  }
  return { targets: linkedTargets, sources: new Set(targetsBySource.keys()) };
};
var SaveStylesheetSourceMismatchBase = TaggedError("SaveStylesheetSourceMismatch");

class SaveStylesheetSourceMismatch extends SaveStylesheetSourceMismatchBase {
}
var parsedPackageStyles = (document, liveStyles) => {
  const source = getDocumentSourceStyles(document, liveStyles);
  switch (source.type) {
    case "captured": {
      if (source.styles !== undefined && source.additions.length === 0)
        return source.styles;
      const addedIds = new Set;
      for (const addition of source.additions) {
        if (addedIds.has(addition.styleId)) {
          throw new SaveStylesheetSourceMismatch({
            message: `Duplicate added style ID: ${addition.styleId}.`,
            divergences: [{ type: "style", styleId: addition.styleId }]
          });
        }
        addedIds.add(addition.styleId);
      }
      if (source.styles === undefined)
        return liveStyles === undefined ? undefined : structuredClone(liveStyles);
      return {
        ...source.styles,
        styles: [...source.styles.styles, ...structuredClone(source.additions)]
      };
    }
    case "missing":
    case "mismatch":
      throw new SaveStylesheetSourceMismatch({
        message: "The parsed package stylesheet source is unavailable.",
        divergences: [{ type: "sourceUnavailable" }]
      });
    default: {
      const unreachable = source;
      return panic(`Unexpected stylesheet source capture: ${JSON.stringify(unreachable)}`);
    }
  }
};
var assertSuppliedStylesMatchSource = (styles, baseDocument) => {
  if (!baseDocument?.originalBuffer)
    return;
  const sourceStyles = parsedPackageStyles(baseDocument);
  if (!sourceStyles)
    return;
  const suppliedById = new Map(styles.styles.map((style) => [style.styleId, style]));
  const sourceById = new Map(sourceStyles.styles.map((style) => [style.styleId, style]));
  const divergentIds = new Set;
  for (const style of sourceStyles.styles) {
    if (canonicalJson(style) !== canonicalJson(suppliedById.get(style.styleId)))
      divergentIds.add(style.styleId);
  }
  for (const style of styles.styles) {
    if (canonicalJson(style) !== canonicalJson(suppliedById.get(style.styleId)))
      divergentIds.add(style.styleId);
  }
  const persistedStyles = {
    ...sourceStyles,
    styles: [
      ...sourceStyles.styles,
      ...styles.styles.filter(({ styleId }) => !sourceById.has(styleId))
    ]
  };
  const suppliedResolver = createStyleEngine(styles);
  const persistedResolver = createStyleEngine(persistedStyles);
  for (const [supplied, persisted] of [
    [
      suppliedResolver.getDefaultParagraphStyle(),
      persistedResolver.getDefaultParagraphStyle()
    ],
    [
      suppliedResolver.getDefaultCharacterStyle(),
      persistedResolver.getDefaultCharacterStyle()
    ],
    [
      suppliedResolver.getDefaultTableStyle(),
      persistedResolver.getDefaultTableStyle()
    ]
  ]) {
    if (supplied?.styleId === persisted?.styleId)
      continue;
    if (supplied)
      divergentIds.add(supplied.styleId);
    if (persisted)
      divergentIds.add(persisted.styleId);
  }
  const divergences = [];
  for (const styleId of divergentIds)
    divergences.push({ type: "style", styleId });
  if (canonicalJson(styles.docDefaults) !== canonicalJson(sourceStyles.docDefaults))
    divergences.push({ type: "docDefaults" });
  if (divergences.length === 0)
    return;
  throw new SaveStylesheetSourceMismatch({
    message: `Supplied stylesheet differs from the parsed package: ${[
      ...divergentIds,
      ...divergences.some(({ type }) => type === "docDefaults") ? ["docDefaults"] : []
    ].join(", ")}.`,
    divergences
  });
};
var saveStylesheet = (source, baseDocument) => {
  switch (source.type) {
    case "package": {
      if (!baseDocument?.originalBuffer)
        return baseDocument?.package.styles;
      return parsedPackageStyles(baseDocument, baseDocument.package.styles);
    }
    case "supplied":
      assertSuppliedStylesMatchSource(source.styles, baseDocument);
      return source.styles;
    default: {
      const unreachable = source;
      return panic(`Unexpected stylesheet source: ${JSON.stringify(unreachable)}`);
    }
  }
};
var MissingSaveStylesheetBase = TaggedError("MissingSaveStylesheet");

class MissingSaveStylesheet extends MissingSaveStylesheetBase {
}
var assertSaveStylesheetAvailable = ({
  pmDoc,
  styles,
  baseDocument,
  stylesheetSource
}) => {
  if (styles !== undefined)
    return;
  if (stylesheetSource.type === "package" && baseDocument !== undefined)
    return;
  pmDoc.descendants((node) => {
    const referencedStyle = (() => {
      switch (node.type.name) {
        case "paragraph": {
          const attrs = expectParagraphAttrs(node);
          return attrs.styleId ?? attrs._originalFormatting?.runProperties?.styleId;
        }
        case "table":
          return expectTableAttrs(node).styleId;
        default:
          return;
      }
    })();
    if (referencedStyle != null || node.marks.some(({ type }) => type.name === "characterStyle"))
      throw new MissingSaveStylesheet({
        message: "Saving style-dependent content requires its authoritative stylesheet."
      });
  });
};
function fromProseDoc(pmDoc, baseDocument, { stylesheetSource, reuse = "none" }) {
  recordDocumentBuilt("conversion");
  assertNoteReferenceOccurrences(pmDoc);
  switch (reuse) {
    case "none": {
      break;
    }
    case "matched": {
      panic('fromProseDoc: reuse "matched" is not implemented');
    }
    default: {
      const unhandled = reuse;
      panic(`fromProseDoc: unhandled reuse ${String(unhandled)}`);
    }
  }
  assertValidProseMirrorDocument(pmDoc, "Cannot convert invalid ProseMirror document to DOCX model");
  const baseContract = baseDocument ? getDocumentParagraphPropertySourceContract(baseDocument) : undefined;
  const proseContractAttribute = pmDoc.attrs[PROSE_PARAGRAPH_SOURCE_CONTRACT_ATTR];
  const proseContract = getProseDocumentParagraphPropertySourceContract(pmDoc);
  const proseCarriesInvalidContract = proseContractAttribute !== null && proseContractAttribute !== undefined && proseContract === null;
  if (proseCarriesInvalidContract || (baseContract ?? null) !== proseContract) {
    throw sourceValidationError("contract_mismatch", "The ProseMirror document does not match its paragraph-property source document.");
  }
  const tokenSources = baseContract && proseContract && baseDocument ? validateParagraphPropertySourceTokens(pmDoc, baseDocument, baseContract) : null;
  const styles = saveStylesheet(stylesheetSource, baseDocument);
  assertSaveStylesheetAvailable({
    pmDoc,
    styles,
    baseDocument,
    stylesheetSource
  });
  const blocks = extractBlocks(pmDoc, "resolve", createStyleEngine(styles));
  joinCommentRangesAcrossParagraphs(blocks);
  joinBookmarkRangesAcrossParagraphs(blocks);
  linkMergePropertyChanges(blocks);
  completeCommentReferences(blocks);
  const linkedSources = restoreLinkedParagraphPropertySources(blocks);
  if (tokenSources) {
    restoreParagraphPropertySourcesByToken(blocks, tokenSources);
  } else if (baseDocument) {
    restoreParagraphPropertySources(blocks, baseDocument.package.document.content, linkedSources.targets, linkedSources.sources);
  }
  visitDocxParagraphs({ documentBody: { content: blocks } }, (paragraph) => {
    if (finalizeParagraphFormatting(paragraph.formatting) === undefined) {
      delete paragraph.formatting;
    }
  });
  const documentBody = { content: blocks };
  if (baseDocument?.package.document.background) {
    documentBody.background = baseDocument.package.document.background;
  }
  if (baseDocument?.package.document.finalSectionProperties) {
    documentBody.finalSectionProperties = baseDocument.package.document.finalSectionProperties;
  }
  if (baseDocument?.package.document.sections) {
    documentBody.sections = buildSections(blocks, documentBody.finalSectionProperties);
  }
  if (baseDocument?.package.document.comments) {
    setDocumentBodyComments(documentBody, baseDocument.package.document.comments);
  }
  const numbering = completeNumberingForDoc(baseDocument?.package.numbering, pmDoc);
  if (baseDocument) {
    const updatedDocument = {
      ...baseDocument,
      package: {
        ...baseDocument.package,
        document: documentBody,
        styles,
        ...numbering ? { numbering } : {}
      }
    };
    const projectedCommentIds = new Set;
    pmDoc.descendants((node) => {
      for (const commentId of getCommentMarkIds(node.marks))
        projectedCommentIds.add(commentId);
    });
    const comments = survivingComments(updatedDocument, projectedCommentIds);
    const keptIds = new Set(comments.map(({ id }) => id));
    const retiredIds = new Set((updatedDocument.package.document.comments ?? []).filter(({ id }) => !keptIds.has(id)).map(({ id }) => id));
    if (retiredIds.size > 0) {
      updatedDocument.package.document.content = removeCommentMarkers(updatedDocument.package.document.content, retiredIds);
      setDocumentBodyComments(updatedDocument.package.document, comments);
    }
    copyDocumentParagraphPropertySourceContract(updatedDocument, baseDocument);
    return updatedDocument;
  }
  return {
    package: {
      document: documentBody,
      ...styles ? { styles } : {},
      ...numbering ? { numbering } : {}
    }
  };
}
var isSuggestedMark = (mark) => mark.attrs["provenance"] === "suggested";
var hasSuggestedInsertion = (marks) => marks.some((mark) => mark.type.name === "insertion" && isSuggestedMark(mark));
var isSuggestedCommentMark = (mark) => mark.type.name === "comment" && typeof mark.attrs["suggestionId"] === "string";
function stripSuggestedInlineMarks(marks, readFormattingContext) {
  const hasSuggestedDeletion = marks.some((mark) => mark.type.name === "deletion" && isSuggestedMark(mark));
  const suggestedRunPropertyChange = marks.find((mark) => mark.type.name === "runPropertyChange" && isSuggestedMark(mark));
  const hasSuggestedComment = marks.some(isSuggestedCommentMark);
  if (!hasSuggestedDeletion && !suggestedRunPropertyChange && !hasSuggestedComment) {
    return marks;
  }
  let next = marks.filter((mark) => !((mark.type.name === "deletion" || mark.type.name === "runPropertyChange") && isSuggestedMark(mark) || isSuggestedCommentMark(mark)));
  if (suggestedRunPropertyChange) {
    const { baseParagraphFormatting, inheritedFormatting, styleResolver } = readFormattingContext();
    const previousFormatting = expectRunPropertyChangeMarkAttrs(suggestedRunPropertyChange).changes.at(0)?.previousFormatting;
    const characterStyleMark = marks.find(({ type }) => type.name === "characterStyle");
    const characterStyleAttrs = characterStyleMark ? expectCharacterStyleMarkAttrs(characterStyleMark) : undefined;
    const preservedCharacterStyleAttrs = previousFormatting?.styleId !== undefined && characterStyleAttrs?.styleId === previousFormatting.styleId ? characterStyleAttrs : undefined;
    const paragraphFormatting = paragraphFormattingForRun({
      marks,
      context: {
        baseParagraphFormatting,
        paragraphFormatting: inheritedFormatting
      }
    });
    const styleFormatting = preservedCharacterStyleAttrs ? resolveEffectiveRunStyleFormatting({
      marks,
      paragraphFormatting,
      styleResolver
    }) : paragraphFormatting;
    const effectivePreviousFormatting = mergeTextFormatting(styleFormatting, previousFormatting);
    next = next.filter((mark) => !RUN_FORMATTING_MARK_NAMES.has(mark.type.name));
    for (const restored of textFormattingToMarks(effectivePreviousFormatting, suggestedRunPropertyChange.type.schema, {
      overrideFormatting: previousFormatting,
      directFormatting: previousFormatting
    })) {
      next = restored.addToSet(next);
    }
    if (previousFormatting?.styleId) {
      const characterStyle = suggestedRunPropertyChange.type.schema.marks["characterStyle"];
      if (characterStyle) {
        next = characterStyle.create(preservedCharacterStyleAttrs ?? {
          styleId: previousFormatting.styleId
        }).addToSet(next);
      }
    }
  }
  return next;
}
function stripSuggestedParagraphPropertyChanges(node) {
  const propertyChanges = expectParagraphAttrs(node)._propertyChanges;
  if (!Array.isArray(propertyChanges)) {
    return null;
  }
  if (!propertyChanges.some(({ info }) => info.provenance === "suggested")) {
    return null;
  }
  const removal = removeParagraphPropertyChanges(propertyChanges, ({ info }) => info.provenance === "suggested");
  if (removal.type === "unchanged") {
    return null;
  }
  const nextAttrs = {
    ...node.attrs,
    _propertyChanges: removal.remaining.length > 0 ? removal.remaining : null
  };
  if (removal.type === "restore-previous") {
    Object.assign(nextAttrs, paragraphRejectAttrPatch(removal.previousFormatting));
    nextAttrs["_originalFormatting"] = paragraphRejectOriginalFormatting(removal.previousFormatting, nextAttrs["_originalFormatting"]);
  }
  return nextAttrs;
}
function stripSuggestedNodeAttrs(node) {
  const isSuggested = (info) => "provenance" in info && info.provenance === "suggested";
  const name = node.type.name;
  if (name === "paragraph") {
    const stripped = stripSuggestedParagraphPropertyChanges(node);
    const mark = expectParagraphAttrs(node).pPrMark;
    if (mark && isSuggested(mark.info)) {
      return { ...stripped ?? node.attrs, pPrMark: null };
    }
    if (mark?.deletion && isSuggested(mark.deletion.info)) {
      const { deletion: _suggested, ...added } = mark;
      return { ...stripped ?? node.attrs, pPrMark: added };
    }
    return stripped;
  }
  if (name === "tableRow") {
    const rowAttrs = expectTableRowAttrs(node);
    if (rowAttrs.trDel?.provenance === "suggested") {
      return { ...rowAttrs, trDel: null };
    }
    return null;
  }
  if (name === "tableCell" || name === "tableHeader") {
    const cellAttrs = expectTableCellAttrs(node);
    const marker = cellAttrs.cellMarker;
    if (marker && marker.kind !== "merge" && marker.info.provenance === "suggested") {
      return { ...cellAttrs, cellMarker: null };
    }
  }
  if (name === "blockCustomXml") {
    const attrs = expectBlockCustomXmlAttrs(node);
    if (attrs.deletion !== undefined && attrs.deletion !== null && isSuggested(attrs.deletion.info))
      return { ...attrs, deletion: null };
  }
  return null;
}
function isSuggestedInsertedNode(node) {
  const name = node.type.name;
  if (name === "paragraph") {
    return expectParagraphAttrs(node)._suggestedInsert != null;
  }
  if (name === "table") {
    return expectTableAttrs(node)._suggestedInsert != null;
  }
  if (name === "tableRow") {
    return expectTableRowAttrs(node).trIns?.provenance === "suggested";
  }
  if (name === "tableCell" || name === "tableHeader") {
    const marker = expectTableCellAttrs(node).cellMarker;
    return marker?.kind === "ins" && marker.info.provenance === "suggested";
  }
  return false;
}
var savedParagraphRunStyleContext = (paragraph, styleResolver) => {
  const context = paragraphRunStyleContext(paragraph, styleResolver);
  if (paragraph.content.size === 0)
    return context;
  const attrs = expectParagraphAttrs(paragraph);
  const source = resolveParagraphInheritedRunFormatting({
    styleId: attrs.styleId,
    styleResolver,
    tableRunFormatting: attrs._tableRunFormatting
  });
  return { ...context, paragraphFormatting: source.inheritedFormatting };
};
function mapSuggestionStrippedNode(node, readFormattingContext, styleEngine) {
  if (node.isInline) {
    if (hasSuggestedInsertion(node.marks)) {
      return null;
    }
    const marks = stripSuggestedInlineMarks(node.marks, readFormattingContext);
    return marks === node.marks ? node : node.mark(marks);
  }
  if (isSuggestedInsertedNode(node)) {
    return null;
  }
  const nextAttrs = stripSuggestedNodeAttrs(node);
  const unwrapCustomXml = node.type.name === "blockCustomXml" && (() => {
    const insertion = expectBlockCustomXmlAttrs(node).insertion;
    return insertion !== undefined && insertion !== null && "provenance" in insertion.info && insertion.info.provenance === "suggested";
  })();
  const children = [];
  let changed = nextAttrs !== null;
  let resolvedChildContext;
  const readChildFormattingContext = node.type.name === "paragraph" ? () => {
    if (resolvedChildContext)
      return resolvedChildContext;
    const { styleResolver } = readFormattingContext();
    const paragraphStyleContext = savedParagraphRunStyleContext(node, styleResolver);
    resolvedChildContext = {
      baseParagraphFormatting: paragraphStyleContext.baseParagraphFormatting,
      inheritedFormatting: paragraphStyleContext.paragraphFormatting,
      styleResolver
    };
    return resolvedChildContext;
  } : readFormattingContext;
  node.forEach((child) => {
    const mapped = mapSuggestionStrippedNode(child, readChildFormattingContext, styleEngine);
    if (mapped === null) {
      changed = true;
      return;
    }
    if (Array.isArray(mapped)) {
      changed = true;
      children.push(...mapped);
      return;
    }
    if (mapped !== child) {
      changed = true;
    }
    children.push(mapped);
  });
  if (unwrapCustomXml) {
    const { _originallyEmpty } = expectBlockCustomXmlAttrs(node);
    if (_originallyEmpty === true) {
      const innerDoc = node.type.schema.node("doc", null, children);
      if (isStillSyntheticFiller(extractBlocks(innerDoc, "inherit", styleEngine)))
        return [];
    }
    return children;
  }
  if (!changed) {
    return node;
  }
  const content = Fragment.fromArray(children);
  return recreateProseNodeWithParagraphPropertySource(node, {
    ...nextAttrs === null ? {} : { attrs: nextAttrs },
    content
  });
}
function stripSuggestedProvenance(doc, styleResolver) {
  const stripped = mapSuggestionStrippedNode(doc, () => ({
    baseParagraphFormatting: undefined,
    inheritedFormatting: undefined,
    styleResolver
  }), styleResolver);
  return stripped === null || Array.isArray(stripped) ? doc : stripped;
}
function materializeNumberedRefValues(doc) {
  const results = resolveNumberedRefFields(doc);
  if (results.size === 0) {
    return doc;
  }
  const visit = (node) => {
    if (node.type.name === "field" || node.type.name === "structuredField") {
      const displayText = results.get(node);
      if (displayText !== undefined) {
        return recreateProseNodeWithParagraphPropertySource(node, {
          attrs: { ...node.attrs, displayText }
        });
      }
      return node;
    }
    if (node.childCount === 0) {
      return node;
    }
    const children = [];
    let changed = false;
    node.forEach((child) => {
      const mappedChild = visit(child);
      children.push(mappedChild);
      changed ||= mappedChild !== child;
    });
    return changed ? recreateProseNodeWithParagraphPropertySource(node, {
      content: Fragment.fromArray(children)
    }) : node;
  };
  return visit(doc);
}
function extractBlocks(inputDoc, refResolution = "resolve", styleResolver = null) {
  const strippedDoc = stripSuggestedProvenance(inputDoc, styleResolver);
  const pmDoc = refResolution === "resolve" ? materializeNumberedRefValues(strippedDoc) : strippedDoc;
  const blocks = [];
  const textBoxAnchorMarkers = new Map;
  const documentCounts = buildDocumentTrackedChangeCounts(pmDoc);
  let pendingPageBreaks = 0;
  let previousStandaloneTextBox = null;
  const flushPendingPageBreaks = () => {
    for (let index = 0;index < pendingPageBreaks; index += 1) {
      blocks.push(createPageBreakParagraph());
    }
    pendingPageBreaks = 0;
  };
  const appendPendingPageBreaksToPreviousParagraph = () => {
    const previousBlock = blocks.at(-1);
    if (previousBlock?.type !== "paragraph") {
      return false;
    }
    appendPageBreaks(previousBlock, pendingPageBreaks);
    pendingPageBreaks = 0;
    return true;
  };
  pmDoc.forEach((node) => {
    if (node.type.name === "pageBreak") {
      pendingPageBreaks += 1;
      previousStandaloneTextBox = null;
      return;
    }
    if (node.type.name === "paragraph") {
      const paragraph = convertPMParagraph(node, documentCounts, textBoxAnchorMarkers, styleResolver);
      prependPageBreaks(paragraph, pendingPageBreaks);
      pendingPageBreaks = 0;
      blocks.push(paragraph);
      previousStandaloneTextBox = null;
    } else if (node.type.name === "table") {
      if (pendingPageBreaks > 0 && !appendPendingPageBreaksToPreviousParagraph()) {
        flushPendingPageBreaks();
      }
      blocks.push(convertPMTable(node, documentCounts, styleResolver));
      previousStandaloneTextBox = null;
    } else if (node.type.name === "textBox") {
      previousStandaloneTextBox = appendTextBoxBlock(blocks, node, {
        pendingPageBreaks,
        previousStandaloneTextBox,
        textBoxAnchorMarkers,
        styleResolver
      });
      pendingPageBreaks = 0;
    } else if (node.type.name === "blockSdt") {
      if (pendingPageBreaks > 0 && !appendPendingPageBreaksToPreviousParagraph()) {
        flushPendingPageBreaks();
      }
      blocks.push(convertPMBlockSdt(node, styleResolver));
      previousStandaloneTextBox = null;
    } else if (node.type.name === "blockCustomXml") {
      blocks.push(convertPMBlockCustomXml(node, styleResolver));
      previousStandaloneTextBox = null;
    } else if (node.type.name === "preservedBlock") {
      const { xml, readerText } = expectPreservedBlockAttrs(node);
      blocks.push({
        type: "preservedBlock",
        xml,
        ...readerText === undefined ? {} : { readerText }
      });
      previousStandaloneTextBox = null;
    } else if (node.type.name === "blockBookmarkBoundary") {
      blocks.push(blockBookmarkMarker(node));
      previousStandaloneTextBox = null;
    } else if (node.type.name === "blockMoveRangeBoundary") {
      blocks.push({ ...expectMoveRangeBoundaryAttrs(node) });
      previousStandaloneTextBox = null;
    } else if (node.type.name === "blockCommentRangeBoundary") {
      blocks.push({ ...expectCommentRangeBoundaryAttrs(node).marker });
      previousStandaloneTextBox = null;
    }
  });
  if (pendingPageBreaks > 0 && !appendPendingPageBreaksToPreviousParagraph()) {
    flushPendingPageBreaks();
  }
  removeUnresolvedTextBoxAnchors(blocks, textBoxAnchorMarkers);
  keepOneRecordCarriedByIdentity(blocks);
  keepTheSectionBreakOnTheLastParagraphThatCarriesIt(blocks);
  return blocks;
}
var keepOneRecordCarriedByIdentity = (blocks) => {
  const seen = new WeakSet;
  const isAuthored = (value) => {
    if (value === undefined) {
      return true;
    }
    if (seen.has(value)) {
      return false;
    }
    seen.add(value);
    return true;
  };
  const keepFirst = (record) => {
    if (!isAuthored(record.preservedAttributes)) {
      delete record.preservedAttributes;
    }
    if (!isAuthored(record.bookmarks)) {
      delete record.bookmarks;
    }
    if (!isAuthored(record.moveRangeMarkers)) {
      delete record.moveRangeMarkers;
    }
    if (!isAuthored(record.preserved)) {
      delete record.preserved;
    }
  };
  visitBlockTreeRecords(blocks, (record) => {
    keepFirst(record);
    return BLOCK_TREE_DESCENT.descend;
  });
};
var keepTheSectionBreakOnTheLastParagraphThatCarriesIt = (blocks) => {
  const lastCarrier = new Map;
  visitBlockTreeRecords(blocks, (record) => {
    if (record.type !== "paragraph" || record.sectionProperties === undefined) {
      return BLOCK_TREE_DESCENT.descend;
    }
    const earlier = lastCarrier.get(record.sectionProperties);
    if (earlier) {
      delete earlier.sectionProperties;
    }
    lastCarrier.set(record.sectionProperties, record);
    return BLOCK_TREE_DESCENT.descend;
  });
};
function blockBookmarkMarker(node) {
  return bookmarkMarkerFromAttrs(expectBookmarkBoundaryAttrs(node));
}
function convertPMBlockSdt(node, styleResolver) {
  const attrs = expectBlockSdtAttrs(node);
  const properties = { sdtType: attrs.sdtType };
  if (attrs.alias) {
    properties.alias = attrs.alias;
  }
  if (attrs.tag) {
    properties.tag = attrs.tag;
  }
  if (typeof attrs.id === "number") {
    properties.id = attrs.id;
  }
  if (attrs.lock) {
    properties.lock = attrs.lock;
  }
  if (attrs.placeholder) {
    properties.placeholder = attrs.placeholder;
  }
  if (attrs.showingPlaceholder !== undefined) {
    properties.showingPlaceholder = attrs.showingPlaceholder;
  }
  if (attrs.dateFormat) {
    properties.dateFormat = attrs.dateFormat;
  }
  if (attrs.dateValueISO) {
    properties.dateValueISO = attrs.dateValueISO;
  }
  if (attrs.listItems) {
    properties.listItems = decodeSdtListItems(attrs.listItems);
  }
  if (typeof attrs.dropdownLastValue === "string") {
    properties.dropdownLastValue = attrs.dropdownLastValue;
  }
  if (typeof attrs.checked === "boolean") {
    properties.checked = attrs.checked;
  }
  if (attrs._preserved) {
    properties.preserved = attrs._preserved;
  }
  if (attrs.rawEndPropertiesXml) {
    properties.rawEndPropertiesXml = attrs.rawEndPropertiesXml;
  }
  if (attrs.endProperties) {
    properties.endProperties = attrs.endProperties;
  }
  if (attrs.rawSdtChildrenBeforeContent) {
    properties.rawSdtChildrenBeforeContent = attrs.rawSdtChildrenBeforeContent;
  }
  if (attrs.rawSdtChildrenAfterContent) {
    properties.rawSdtChildrenAfterContent = attrs.rawSdtChildrenAfterContent;
  }
  const innerDoc = node.type.schema.node("doc", null, node.content);
  const extracted = extractBlocks(innerDoc, "inherit", styleResolver);
  const wasOriginallyEmpty = attrs._originallyEmpty === true;
  const content = wasOriginallyEmpty && isStillSyntheticFiller(extracted) ? [] : extracted;
  return { type: "blockSdt", properties, content };
}
function convertPMBlockCustomXml(node, styleResolver) {
  const { openingXml, closingXml, _originallyEmpty, insertion, deletion } = expectBlockCustomXmlAttrs(node);
  const innerDoc = node.type.schema.node("doc", null, node.content);
  const extracted = extractBlocks(innerDoc, "inherit", styleResolver);
  const content = _originallyEmpty === true && isStillSyntheticFiller(extracted) ? [] : extracted;
  return {
    type: "blockCustomXml",
    openingXml,
    closingXml,
    content,
    ...insertion === undefined || insertion === null ? {} : { insertion },
    ...deletion === undefined || deletion === null ? {} : { deletion }
  };
}
function isStillSyntheticFiller(blocks) {
  if (blocks.length !== 1) {
    return false;
  }
  const block = blocks[0];
  if (!block || block.type !== "paragraph") {
    return false;
  }
  if (block.content.length !== 0) {
    return false;
  }
  if (block.formatting !== undefined) {
    return false;
  }
  if (block.sectionProperties !== undefined) {
    return false;
  }
  if (block.propertyChanges !== undefined) {
    return false;
  }
  if (block.pPrMark !== undefined) {
    return false;
  }
  return true;
}
function appendTextBoxBlock(blocks, node, options) {
  const attrs = expectTextBoxAttrs(node);
  let paragraph = convertPMTextBox(node, options.styleResolver);
  const previousBlock = blocks.at(-1);
  if (attrs._docxPlacement === "inlineWithPrevious" && previousBlock?.type === "paragraph") {
    appendPageBreaks(previousBlock, options.pendingPageBreaks);
    const anchorId = attrs._docxAnchorId;
    const anchorMarker = anchorId ? options.textBoxAnchorMarkers.get(anchorId) : undefined;
    const textBoxRun = findTextBoxShapeRun(paragraph.content);
    if (anchorId && anchorMarker && textBoxRun && replaceTextBoxAnchorInBlocks(blocks, anchorMarker, textBoxRun)) {
      options.textBoxAnchorMarkers.delete(anchorId);
      return null;
    }
    if (!mergeTextBoxIntoTrailingInlineSdts(previousBlock, paragraph, attrs._docxInlineSdts ?? [])) {
      previousBlock.content.push(...paragraph.content);
    }
    return null;
  }
  if (attrs._docxPlacement === "standalone" && attrs._docxGroupId && options.previousStandaloneTextBox?.groupId === attrs._docxGroupId) {
    if (!mergeTextBoxIntoTrailingInlineSdts(options.previousStandaloneTextBox.paragraph, paragraph, attrs._docxInlineSdts ?? [])) {
      options.previousStandaloneTextBox.paragraph.content.push(...paragraph.content);
    }
    return options.previousStandaloneTextBox;
  }
  const host = attrs._docxPlacement === "standalone" ? textBoxHostParagraph(node) : undefined;
  if (host) {
    const hostParagraph = convertPMParagraph(host, undefined, undefined, options.styleResolver);
    hostParagraph.content = paragraph.content;
    paragraph = hostParagraph;
  }
  if (attrs._docxPlacement === "standalone" && attrs._preservedAttributes?.length) {
    paragraph.preservedAttributes = attrs._preservedAttributes;
  }
  prependPageBreaks(paragraph, options.pendingPageBreaks);
  blocks.push(paragraph);
  return attrs._docxPlacement === "standalone" && attrs._docxGroupId ? { paragraph, groupId: attrs._docxGroupId } : null;
}
function mergeTextBoxIntoTrailingInlineSdts(target, incoming, inlineSdts) {
  if (inlineSdts.length === 0 || incoming.content.length !== 1) {
    return false;
  }
  const incomingSdt = incoming.content.at(0);
  const outerAttrs = inlineSdts.at(0);
  if (!outerAttrs || incomingSdt?.type !== "inlineSdt") {
    return false;
  }
  let targetSdt;
  for (let index = target.content.length - 1;index >= 0; index -= 1) {
    const content = target.content[index];
    if (content?.type === "inlineSdt" && sdtPropertiesMatchAttrs(content.properties, outerAttrs)) {
      targetSdt = content;
      break;
    }
  }
  if (!targetSdt) {
    return false;
  }
  return mergeInlineSdtNodes(targetSdt, incomingSdt, inlineSdts, 0);
}
function mergeInlineSdtNodes(target, incoming, inlineSdts, index) {
  const attrs = inlineSdts[index];
  if (!attrs || !sdtPropertiesMatchAttrs(target.properties, attrs) || !sdtPropertiesMatchAttrs(incoming.properties, attrs)) {
    return false;
  }
  if (index === inlineSdts.length - 1) {
    target.content.push(...incoming.content);
    return true;
  }
  const incomingNested = incoming.content.at(0);
  const nestedAttrs = inlineSdts[index + 1];
  if (!nestedAttrs || incomingNested?.type !== "inlineSdt") {
    return false;
  }
  let targetNested;
  for (let nestedIndex = target.content.length - 1;nestedIndex >= 0; nestedIndex -= 1) {
    const content = target.content[nestedIndex];
    if (content?.type === "inlineSdt" && sdtPropertiesMatchAttrs(content.properties, nestedAttrs)) {
      targetNested = content;
      break;
    }
  }
  if (!targetNested) {
    target.content.push(incomingNested);
    return true;
  }
  return mergeInlineSdtNodes(targetNested, incomingNested, inlineSdts, index + 1);
}
function findTextBoxShapeRun(content) {
  for (const item of content) {
    if (item.type === "run") {
      if (item.content.some((runContent) => runContent.type === "shape" && runContent.shape.shapeType === "textBox")) {
        return item;
      }
      continue;
    }
    if (item.type === "inlineSdt" || item.type === "hyperlink" || item.type === "inlineWrapper" || item.type === "insertion" || item.type === "deletion" || item.type === "moveFrom" || item.type === "moveTo") {
      const nestedContent = item.type === "hyperlink" ? item.children : item.content;
      const run = findTextBoxShapeRun(nestedContent);
      if (run) {
        return run;
      }
    }
  }
  return;
}
function replaceTextBoxAnchorInBlocks(blocks, marker, textBoxRun) {
  for (const block of blocks) {
    if (block.type === "paragraph") {
      if (editTextBoxAnchorInContent(block.content, marker, textBoxRun)) {
        return true;
      }
      continue;
    }
    if (block.type === "table") {
      for (const row of block.rows) {
        for (const cell of row.cells) {
          if (replaceTextBoxAnchorInBlocks(cell.content, marker, textBoxRun)) {
            return true;
          }
        }
      }
      continue;
    }
    if (block.type !== "blockSdt" && block.type !== "blockCustomXml") {
      continue;
    }
    if (replaceTextBoxAnchorInBlocks(block.content, marker, textBoxRun)) {
      return true;
    }
  }
  return false;
}
var textBoxAnchorHost = (item) => {
  switch (item.type) {
    case "hyperlink":
      return item.children;
    case "simpleField":
      return item.content;
    case "complexField":
      return item.fieldResult;
    case "inlineSdt":
    case "insertion":
    case "deletion":
    case "moveFrom":
    case "moveTo":
    case "inlineWrapper":
      return item.content;
    case "run":
    case "bookmarkStart":
    case "bookmarkEnd":
    case "commentRangeStart":
    case "commentRangeEnd":
    case "commentReference":
    case "moveFromRangeStart":
    case "moveFromRangeEnd":
    case "moveToRangeStart":
    case "moveToRangeEnd":
    case "mathEquation":
    case "preservedInline":
      return;
    default: {
      const unsupported = item;
      panic(`Unsupported paragraph content: ${JSON.stringify(unsupported)}`);
    }
  }
};
function editTextBoxAnchorInContent(content, marker, replacement) {
  const anchorSlot = marker.content.at(0);
  if (!anchorSlot)
    return false;
  for (const [index, item] of content.entries()) {
    if (item.type === "run") {
      const slotIndex = item.content.indexOf(anchorSlot);
      if (slotIndex >= 0) {
        item.content.splice(slotIndex, 1, ...replacement?.content ?? []);
        if (item.content.length === 0)
          content.splice(index, 1);
        return true;
      }
    }
    const nestedContent = textBoxAnchorHost(item);
    if (!nestedContent) {
      continue;
    }
    const hadContent = nestedContent.length > 0;
    if (editTextBoxAnchorInContent(nestedContent, marker, replacement)) {
      if (!replacement && hadContent && nestedContent.length === 0 && item.type !== "simpleField" && item.type !== "complexField") {
        content.splice(index, 1);
      }
      return true;
    }
  }
  return false;
}
function removeUnresolvedTextBoxAnchors(blocks, markers) {
  for (const marker of markers.values()) {
    removeTextBoxAnchorFromBlocks(blocks, marker);
  }
}
function removeTextBoxAnchorFromBlocks(blocks, marker) {
  for (const block of blocks) {
    if (block.type === "paragraph") {
      if (editTextBoxAnchorInContent(block.content, marker)) {
        return true;
      }
      continue;
    }
    if (block.type === "table") {
      for (const row of block.rows) {
        for (const cell of row.cells) {
          if (removeTextBoxAnchorFromBlocks(cell.content, marker)) {
            return true;
          }
        }
      }
      continue;
    }
    if (block.type !== "blockSdt" && block.type !== "blockCustomXml") {
      continue;
    }
    if (removeTextBoxAnchorFromBlocks(block.content, marker)) {
      return true;
    }
  }
  return false;
}
function listRenderingFromAttrs(attrs) {
  const numId = paragraphNumberingReferenceId(effectiveParagraphNumbering(paragraphNumberingSourcesFromBoundary({
    numPr: attrs.numPr,
    numPrFromStyle: attrs.numPrFromStyle
  })));
  if (numId === undefined) {
    return;
  }
  if (!hasListRendering(attrs)) {
    return;
  }
  return listRenderingFieldsFromAttrs({ attrs, numId });
}
function createPageBreakParagraph() {
  const breakContent = { type: "break", breakType: "page" };
  const run = { type: "run", content: [breakContent] };
  return {
    type: "paragraph",
    content: [run]
  };
}
function createPageBreakRun() {
  return {
    type: "run",
    content: [{ type: "break", breakType: "page" }]
  };
}
function prependPageBreaks(paragraph, count) {
  for (let index = 0;index < count; index += 1) {
    paragraph.content.unshift(createPageBreakRun());
  }
}
function appendPageBreaks(paragraph, count) {
  for (let index = 0;index < count; index += 1) {
    paragraph.content.push(createPageBreakRun());
  }
}
function convertPMParagraph(node, documentCounts, textBoxAnchorMarkers, styleResolver = null) {
  const attrs = expectParagraphAttrs(node);
  const paragraphStyleContext = savedParagraphRunStyleContext(node, styleResolver);
  let content = extractParagraphContent(node, documentCounts, attrs._emptyHyperlinks ?? undefined, textBoxAnchorMarkers, attrs.renderedPageBreakBefore === true, {
    baseParagraphFormatting: paragraphStyleContext.baseParagraphFormatting,
    inheritedFormatting: paragraphStyleContext.paragraphFormatting,
    styleResolver
  });
  const bookmarks = attrs.bookmarks;
  if (bookmarks && bookmarks.length > 0) {
    const starts = bookmarks.map((b) => ({
      type: "bookmarkStart",
      id: b.id,
      name: b.name
    }));
    const ends = bookmarks.map((b) => ({
      type: "bookmarkEnd",
      id: b.id
    }));
    content = [...starts, ...content, ...ends];
  }
  const paragraph = {
    type: "paragraph",
    content
  };
  if (attrs.paraId) {
    paragraph.paraId = attrs.paraId;
  }
  if (attrs.textId) {
    paragraph.textId = attrs.textId;
  }
  if (attrs.reviewCarrier) {
    paragraph.reviewCarrier = attrs.reviewCarrier;
  }
  const pFormatting = paragraphAttrsToFormatting(attrs);
  if (pFormatting) {
    paragraph.formatting = pFormatting;
  }
  const inheritedIndentation = effectiveParagraphNumbering(paragraphNumberingSourcesFromBoundary({
    numPr: attrs.numPr,
    numPrFromStyle: attrs.numPrFromStyle
  }))?.kind === "reference" ? paragraphIndentationFromFormatting(attrs._resolvedFormatting) : undefined;
  if (inheritedIndentation) {
    assignParagraphIndentationProjection({
      paragraph,
      authored: pFormatting,
      inherited: inheritedIndentation
    });
  } else {
    registerStatedParagraphFormatting(paragraph);
  }
  const listRendering = listRenderingFromAttrs(attrs);
  if (listRendering) {
    paragraph.listRendering = listRendering;
  }
  normalizeFoldedListNumbers(paragraph);
  if (attrs._instructionContinues) {
    paragraph.instructionContinues = true;
  }
  if (attrs.renderedPageBreakBefore) {
    paragraph.renderedPageBreakBefore = true;
  }
  if (attrs._sectionProperties) {
    paragraph.sectionProperties = attrs._sectionProperties;
  }
  if (attrs._propertyChanges && attrs._propertyChanges.length > 0) {
    paragraph.propertyChanges = attrs._propertyChanges.map(propertyChangeFromAttrs);
  }
  if (attrs.pPrMark) {
    paragraph.pPrMark = paragraphMarkFromAttrs(attrs.pPrMark);
  }
  if (attrs._markPropertyChange !== undefined) {
    const change = attrs._markPropertyChange;
    paragraph.markPropertyChange = {
      ...change,
      info: withoutReviewProvenance(change.info)
    };
  }
  if (attrs._preservedAttributes && attrs._preservedAttributes.length > 0) {
    paragraph.preservedAttributes = attrs._preservedAttributes;
  }
  const finalizedFormatting = finalizeParagraphFormatting(paragraph.formatting);
  if (finalizedFormatting === undefined) {
    delete paragraph.formatting;
  } else {
    paragraph.formatting = finalizedFormatting;
  }
  linkParagraphPropertySourceCandidate(paragraph, node);
  return paragraph;
}
var withoutReviewProvenance = (info) => {
  const serialized = { ...info };
  Reflect.deleteProperty(serialized, "provenance");
  Reflect.deleteProperty(serialized, "suggestionId");
  return serialized;
};
var paragraphMarkFromAttrs = (mark) => ({
  ...mark,
  info: withoutReviewProvenance(mark.info),
  ...mark.deletion === undefined ? {} : {
    deletion: {
      ...mark.deletion,
      info: withoutReviewProvenance(mark.deletion.info)
    }
  }
});
var propertyChangeFromAttrs = (change) => {
  const { previousFormatting, currentFormatting, info, ...changeInfo } = change;
  const serializedInfo = { ...info };
  Reflect.deleteProperty(serializedInfo, "provenance");
  Reflect.deleteProperty(serializedInfo, "suggestionId");
  const normalizedChangeInfo = { ...changeInfo, info: serializedInfo };
  if (previousFormatting === undefined) {
    return currentFormatting === undefined ? normalizedChangeInfo : { ...normalizedChangeInfo, currentFormatting };
  }
  const { numPr, numPrFromStyle, ...previousWithoutNumPr } = previousFormatting;
  const normalizedPrevious = numPr == null ? previousWithoutNumPr : { ...previousWithoutNumPr, numPr };
  for (const key of LIST_RENDERING_ATTR_KEYS) {
    if (normalizedPrevious[key] == null)
      Reflect.deleteProperty(normalizedPrevious, key);
  }
  if (normalizedPrevious.listMarkerTemplate != null)
    normalizedPrevious.listMarker = normalizedPrevious.listMarkerTemplate;
  return {
    ...normalizedChangeInfo,
    previousFormatting: {
      ...normalizedPrevious,
      ...numPrFromStyle == null ? {} : { numPrFromStyle }
    },
    ...currentFormatting !== undefined && { currentFormatting }
  };
};
var authoredParagraphValue = (field, value, orig, resolved) => {
  if (value === undefined) {
    return;
  }
  if (orig?.[field] !== undefined) {
    return value;
  }
  return sameResolvedValue(value, resolved?.[field]) ? undefined : value;
};
function assignBooleanToggle(result, attrs, orig, key) {
  const value = authoredParagraphValue(key, attrs[key] ?? undefined, orig, attrs._resolvedFormatting);
  if (value === (orig[key] ?? undefined)) {
    return;
  }
  if (value === undefined) {
    Reflect.deleteProperty(result, key);
  } else {
    result[key] = value;
  }
}
var PARAGRAPH_INDENTATION_VALUE_FIELDS = [
  "indentLeft",
  "indentRight",
  "indentFirstLine"
];
function assignParagraphIndentation(result, attrs, orig) {
  let changed = false;
  for (const key of PARAGRAPH_INDENTATION_VALUE_FIELDS) {
    const value = authoredParagraphValue(key, attrs[key] ?? undefined, orig, attrs._resolvedFormatting);
    if (value === (orig[key] ?? undefined)) {
      continue;
    }
    changed = true;
    if (value === undefined) {
      Reflect.deleteProperty(result, key);
    } else {
      result[key] = value;
    }
  }
  const hanging = result.indentFirstLine !== undefined && attrs.hangingIndent === true;
  if (!changed && hanging === (orig.hangingIndent === true) && !(result.indentFirstLine !== undefined && orig.hangingIndent === false)) {
    return;
  }
  if (hanging) {
    result.hangingIndent = true;
  } else {
    Reflect.deleteProperty(result, "hangingIndent");
  }
}
function paragraphAttrsToFormatting(attrs) {
  const directAlignment = directParagraphAlignment(attrs);
  const directSpacing = directParagraphSpacing(attrs);
  const spaceBefore = Reflect.get(attrs, "spaceBefore");
  const spaceAfter = Reflect.get(attrs, "spaceAfter");
  const beforeHasAutospacingBase = hasAutospacingBaseSide(attrs._autospacingBase, "before");
  const afterHasAutospacingBase = hasAutospacingBaseSide(attrs._autospacingBase, "after");
  const beforeOriginalAutospacing = attrs._originalFormatting?.beforeAutospacing === true;
  const afterOriginalAutospacing = attrs._originalFormatting?.afterAutospacing === true;
  const beforeAutospacingEdited = beforeHasAutospacingBase ? !autospacingMatchesBase(attrs._autospacingBase, "before", spaceBefore) : beforeOriginalAutospacing && attrs._autospacingBase == null;
  const afterAutospacingEdited = afterHasAutospacingBase ? !autospacingMatchesBase(attrs._autospacingBase, "after", spaceAfter) : afterOriginalAutospacing && attrs._autospacingBase == null;
  const beforeIsInherited = attrs.spacingFromDocDefaults?.before === true || attrs.spacingFromImplicitDefaultStyle?.before === true;
  const afterIsInherited = attrs.spacingFromDocDefaults?.after === true || attrs.spacingFromImplicitDefaultStyle?.after === true;
  const shouldSerializeSpaceBefore = typeof spaceBefore === "number" && (attrs.spacingExplicit?.before === true || beforeAutospacingEdited || !beforeIsInherited && !beforeHasAutospacingBase);
  const shouldSerializeSpaceAfter = typeof spaceAfter === "number" && (attrs.spacingExplicit?.after === true || afterAutospacingEdited || !afterIsInherited && !afterHasAutospacingBase);
  const hasDirectLineSpacing = directSpacing?.lineSpacing !== undefined;
  const hasDirectLineSpacingRule = directSpacing?.lineSpacingRule !== undefined;
  if (attrs._originalFormatting) {
    const orig = attrs._originalFormatting;
    const result = { ...orig };
    if (beforeAutospacingEdited) {
      result.beforeAutospacing = false;
      if (typeof spaceBefore === "number") {
        result.spaceBefore = spaceBefore;
      } else {
        delete result.spaceBefore;
      }
    }
    if (afterAutospacingEdited) {
      result.afterAutospacing = false;
      if (typeof spaceAfter === "number") {
        result.spaceAfter = spaceAfter;
      } else {
        delete result.spaceAfter;
      }
    }
    if (orig.spaceBefore !== undefined || attrs.spacingExplicit?.before) {
      if (typeof spaceBefore === "number") {
        result.spaceBefore = spaceBefore;
      } else {
        Reflect.deleteProperty(result, "spaceBefore");
      }
    }
    if (orig.spaceAfter !== undefined || attrs.spacingExplicit?.after) {
      if (typeof spaceAfter === "number") {
        result.spaceAfter = spaceAfter;
      } else {
        Reflect.deleteProperty(result, "spaceAfter");
      }
    }
    const originalHasDirectLineSpacing = orig.lineSpacing !== undefined;
    if (hasDirectLineSpacing || originalHasDirectLineSpacing) {
      if (typeof attrs.lineSpacing === "number") {
        result.lineSpacing = attrs.lineSpacing;
      } else {
        Reflect.deleteProperty(result, "lineSpacing");
      }
    }
    const originalHasDirectLineSpacingRule = orig.lineSpacingRule !== undefined;
    if (hasDirectLineSpacingRule || originalHasDirectLineSpacingRule) {
      if (attrs.lineSpacingRule) {
        result.lineSpacingRule = attrs.lineSpacingRule;
      } else {
        Reflect.deleteProperty(result, "lineSpacingRule");
      }
    }
    if (directAlignment === undefined) {
      Reflect.deleteProperty(result, "alignment");
    } else {
      result.alignment = directAlignment;
    }
    const statedNumbering = attrs.numPr;
    if (isStyleSourcedParagraphNumbering(statedNumbering, attrs.numPrFromStyle)) {
      delete result.numPr;
      delete result.numPrFromStyle;
    } else if (!sameStatedParagraphNumbering(statedNumbering, orig.numPr)) {
      if (statedNumbering !== undefined) {
        result.numPr = statedNumbering;
      } else {
        delete result.numPr;
      }
      delete result.numPrFromStyle;
    } else if (!sameStatedParagraphNumbering(attrs.numPrFromStyle ?? undefined, orig.numPrFromStyle)) {
      if (attrs.numPrFromStyle == null) {
        delete result.numPrFromStyle;
      } else {
        result.numPrFromStyle = attrs.numPrFromStyle;
      }
    }
    if (attrs.styleId !== (orig.styleId ?? undefined)) {
      if (attrs.styleId) {
        result.styleId = attrs.styleId;
      } else {
        delete result.styleId;
      }
    }
    assignParagraphIndentation(result, attrs, orig);
    assignBooleanToggle(result, attrs, orig, "pageBreakBefore");
    assignBooleanToggle(result, attrs, orig, "widowControl");
    assignBooleanToggle(result, attrs, orig, "keepNext");
    assignBooleanToggle(result, attrs, orig, "keepLines");
    assignBooleanToggle(result, attrs, orig, "runInWithNext");
    assignBooleanToggle(result, attrs, orig, "snapToGrid");
    assignBooleanToggle(result, attrs, orig, "kinsoku");
    assignBooleanToggle(result, attrs, orig, "autoSpaceDE");
    assignBooleanToggle(result, attrs, orig, "autoSpaceDN");
    assignBooleanToggle(result, attrs, orig, "overflowPunctuation");
    assignBooleanToggle(result, attrs, orig, "suppressAutoHyphens");
    if (attrs.spacingExplicit !== orig.spacingExplicit) {
      if (attrs.spacingExplicit) {
        result.spacingExplicit = writableCopy(attrs.spacingExplicit);
      } else {
        delete result.spacingExplicit;
      }
    }
    const bidi = authoredParagraphValue("bidi", directionToAuthoredBidi(attrs.direction), orig, attrs._resolvedFormatting);
    if (bidi !== (orig.bidi ?? undefined)) {
      if (bidi === undefined) {
        delete result.bidi;
      } else {
        result.bidi = bidi;
      }
    }
    return finalizeParagraphFormatting(result);
  }
  const resolved = attrs._resolvedFormatting;
  const authored = (field, value) => authoredParagraphValue(field, value ?? undefined, undefined, resolved);
  const outlineLevel = authored("outlineLevel", Reflect.get(attrs, "outlineLevel"));
  const bidi = authored("bidi", directionToAuthoredBidi(attrs.direction));
  const snapToGrid = authored("snapToGrid", attrs.snapToGrid);
  const numbered = paragraphNumberingReferenceId(effectiveParagraphNumbering(paragraphNumberingSourcesFromBoundary({
    numPr: attrs.numPr,
    numPrFromStyle: attrs.numPrFromStyle
  }))) !== undefined;
  const statedIndent = (value) => value === 0 && !numbered ? undefined : value;
  const indentLeft = statedIndent(authored("indentLeft", attrs.indentLeft));
  const indentRight = authored("indentRight", attrs.indentRight);
  const indentFirstLine = statedIndent(authored("indentFirstLine", attrs.indentFirstLine));
  const borders = authored("borders", attrs.borders);
  const shading = authored("shading", attrs.shading);
  const tabs = authored("tabs", attrs.tabs);
  const contextualSpacing = authored("contextualSpacing", attrs.contextualSpacing);
  const pageBreakBefore = authored("pageBreakBefore", attrs.pageBreakBefore);
  const widowControl = authored("widowControl", attrs.widowControl);
  const keepNext = authored("keepNext", attrs.keepNext);
  const keepLines = authored("keepLines", attrs.keepLines);
  const runInWithNext = authored("runInWithNext", attrs.runInWithNext);
  const kinsoku = authored("kinsoku", attrs.kinsoku);
  const autoSpaceDE = authored("autoSpaceDE", attrs.autoSpaceDE);
  const autoSpaceDN = authored("autoSpaceDN", attrs.autoSpaceDN);
  const overflowPunctuation = authored("overflowPunctuation", attrs.overflowPunctuation);
  const suppressAutoHyphens = authored("suppressAutoHyphens", attrs.suppressAutoHyphens);
  const hasDirectAlignment = directAlignment !== undefined;
  const hasFormatting = hasDirectAlignment || shouldSerializeSpaceBefore || shouldSerializeSpaceAfter || beforeAutospacingEdited || afterAutospacingEdited || hasDirectLineSpacing || hasDirectLineSpacingRule || snapToGrid != null || indentLeft !== undefined || indentRight || indentFirstLine !== undefined || attrs.numPr || attrs.styleId || borders || shading || tabs || outlineLevel !== undefined || contextualSpacing || attrs.spacingExplicit || bidi != null || pageBreakBefore != null || widowControl != null || keepNext != null || keepLines != null || runInWithNext != null || kinsoku != null || autoSpaceDE != null || autoSpaceDN != null || overflowPunctuation != null || suppressAutoHyphens != null;
  if (!hasFormatting) {
    return;
  }
  const f = {};
  if (directAlignment !== undefined) {
    f.alignment = directAlignment;
  }
  if (shouldSerializeSpaceBefore) {
    f.spaceBefore = spaceBefore;
  }
  if (beforeAutospacingEdited) {
    f.beforeAutospacing = false;
  }
  if (shouldSerializeSpaceAfter) {
    f.spaceAfter = spaceAfter;
  }
  if (afterAutospacingEdited) {
    f.afterAutospacing = false;
  }
  if (hasDirectLineSpacing && typeof attrs.lineSpacing === "number") {
    f.lineSpacing = attrs.lineSpacing;
  }
  if (hasDirectLineSpacingRule && attrs.lineSpacingRule) {
    f.lineSpacingRule = attrs.lineSpacingRule;
  }
  if (snapToGrid != null) {
    f.snapToGrid = snapToGrid;
  }
  if (attrs.spacingExplicit) {
    f.spacingExplicit = writableCopy(attrs.spacingExplicit);
  }
  if (indentLeft !== undefined) {
    f.indentLeft = indentLeft;
  }
  if (indentRight) {
    f.indentRight = indentRight;
  }
  if (indentFirstLine !== undefined) {
    f.indentFirstLine = indentFirstLine;
  }
  if (attrs.hangingIndent && indentFirstLine) {
    f.hangingIndent = attrs.hangingIndent;
  }
  if (attrs.numPr !== undefined && !isStyleSourcedParagraphNumbering(attrs.numPr, attrs.numPrFromStyle)) {
    f.numPr = attrs.numPr;
  }
  if (attrs.styleId) {
    f.styleId = attrs.styleId;
  }
  if (borders) {
    f.borders = writableCopy(borders);
  }
  if (shading) {
    f.shading = writableCopy(shading);
  }
  if (tabs) {
    f.tabs = writableCopy(tabs);
  }
  if (outlineLevel !== undefined) {
    f.outlineLevel = outlineLevel;
  }
  if (contextualSpacing) {
    f.contextualSpacing = contextualSpacing;
  }
  if (bidi != null) {
    f.bidi = bidi;
  }
  if (pageBreakBefore != null) {
    f.pageBreakBefore = pageBreakBefore;
  }
  if (widowControl != null) {
    f.widowControl = widowControl;
  }
  if (keepNext != null) {
    f.keepNext = keepNext;
  }
  if (keepLines != null) {
    f.keepLines = keepLines;
  }
  if (runInWithNext != null) {
    f.runInWithNext = runInWithNext;
  }
  if (kinsoku != null) {
    f.kinsoku = kinsoku;
  }
  if (autoSpaceDE != null) {
    f.autoSpaceDE = autoSpaceDE;
  }
  if (autoSpaceDN != null) {
    f.autoSpaceDN = autoSpaceDN;
  }
  if (overflowPunctuation != null) {
    f.overflowPunctuation = overflowPunctuation;
  }
  if (suppressAutoHyphens != null) {
    f.suppressAutoHyphens = suppressAutoHyphens;
  }
  return finalizeParagraphFormatting(f);
}
function createTrackedRunWrapper({
  type,
  info,
  child,
  resolutionJoins
}) {
  const content = child ? [child] : [];
  const provenance = resolutionJoins === undefined ? {} : { resolutionJoins: structuredClone(resolutionJoins) };
  if (type === "insertion") {
    return { type, info, content, ...provenance };
  }
  if (type === "deletion") {
    return { type, info, content, ...provenance };
  }
  if (type === "moveFrom") {
    return { type, info, content, ...provenance };
  }
  return { type, info, content, ...provenance };
}
var byCommentId = (ids) => [...ids].toSorted((a, b) => a - b);
var inlineWrapperHyperlinkOriginOf = (node) => {
  const mark = node.marks.find((candidate) => candidate.type.name === INLINE_WRAPPER_MARK_NAME);
  if (!mark) {
    return;
  }
  const attrs = expectInlineWrapperMarkAttrs(mark);
  if (typeof attrs._docxHyperlinkIndex !== "number" || typeof attrs._docxInsideHyperlinkStackStart !== "number") {
    return;
  }
  return {
    hyperlinkIndex: attrs._docxHyperlinkIndex,
    stackStart: attrs._docxInsideHyperlinkStackStart
  };
};
var isRevisionWrapper = (item) => item.type === "insertion" || item.type === "deletion" || item.type === "moveFrom" || item.type === "moveTo";
var nestInlineWrappers = (stack, content) => {
  const innermost = stack.at(-1);
  if (innermost === undefined) {
    panic("An inline wrapper group carries no layer");
  }
  let wrapper = inlineWrapperMember(innermost, content);
  for (const layer of stack.slice(0, -1).toReversed()) {
    wrapper = inlineWrapperMember(layer, [wrapper]);
  }
  return wrapper;
};
var nestInsideHyperlink = (item, stack, hyperlinkIndex, indices) => {
  if (item.type === "hyperlink") {
    if (indices.get(item) !== hyperlinkIndex) {
      return false;
    }
    item.children = [nestInlineWrappers(stack, item.children)];
    return true;
  }
  if (isRevisionWrapper(item)) {
    let nested = false;
    for (const child of item.content) {
      if (nestInsideHyperlink(child, stack, hyperlinkIndex, indices)) {
        nested = true;
      }
    }
    return nested;
  }
  return false;
};
var nestRevisionAwareInlineWrappers = (items, stack, revisionOuterWrapperCounts, layerIndex = 0) => {
  if (layerIndex === stack.length) {
    return [...items];
  }
  const nested = [];
  let pending = [];
  const closeLayer = () => {
    if (pending.length === 0) {
      return;
    }
    const layer = stack[layerIndex];
    if (layer === undefined) {
      panic("An inline wrapper layer disappeared during reconstruction");
    }
    nested.push(inlineWrapperMember(layer, nestRevisionAwareInlineWrappers(pending, stack, revisionOuterWrapperCounts, layerIndex + 1)));
    pending = [];
  };
  for (const item of items) {
    if (!isRevisionWrapper(item) || (revisionOuterWrapperCounts.get(item) ?? 0) > layerIndex) {
      pending.push(item);
      continue;
    }
    closeLayer();
    item.content = [nestInlineWrappers(stack.slice(layerIndex), item.content)];
    nested.push(item);
  }
  closeLayer();
  return nested;
};
var sameRevisionLayer = (left, right) => left.type === right.type && left.revisionId === right.revisionId && left.author === right.author && left.date === right.date && left.utcDate === right.utcDate && left.initials === right.initials && left.outerWrapperCount === right.outerWrapperCount && JSON.stringify(left.resolutionJoins) === JSON.stringify(right.resolutionJoins);
var revisionInfoFromLayer = (layer) => ({
  id: layer.revisionId,
  author: layer.author,
  ...layer.date ? { date: layer.date } : {},
  ...layer.utcDate ? { utcDate: { attribute: DATE_UTC_ATTRIBUTE, value: layer.utcDate } } : {},
  ...layer.initials ? { initials: layer.initials } : {}
});
var nestRevisionAncestors = (items, ancestorsByWrapper, revisionOuterWrapperCounts) => {
  const nested = [];
  const open = [];
  for (const item of items) {
    if (!isRevisionWrapper(item)) {
      open.length = 0;
      nested.push(item);
      continue;
    }
    const ownLayer = {
      type: item.type,
      revisionId: item.info.id,
      author: item.info.author,
      ...item.info.date ? { date: item.info.date } : {},
      ...item.info.utcDate ? { utcDate: item.info.utcDate.value } : {},
      ...item.info.initials ? { initials: item.info.initials } : {},
      outerWrapperCount: revisionOuterWrapperCounts.get(item) ?? 0,
      ...item.resolutionJoins === undefined ? {} : { resolutionJoins: item.resolutionJoins }
    };
    const path = [...ancestorsByWrapper.get(item) ?? [], ownLayer];
    let shared = 0;
    while (shared < open.length && path[shared] && sameRevisionLayer(open[shared].layer, path[shared])) {
      shared += 1;
    }
    open.length = shared;
    for (const layer of path.slice(shared)) {
      const wrapper = createTrackedRunWrapper({
        type: layer.type,
        info: revisionInfoFromLayer(layer),
        resolutionJoins: layer.resolutionJoins
      });
      revisionOuterWrapperCounts.set(wrapper, layer.outerWrapperCount);
      const parent = open.at(-1)?.wrapper;
      if (parent) {
        parent.content.push(wrapper);
      } else {
        nested.push(wrapper);
      }
      open.push({ layer, wrapper });
    }
    const owner = open.at(-1)?.wrapper;
    if (!owner) {
      panic("A tracked revision path has no owner");
    }
    owner.content.push(...item.content);
  }
  return nested;
};
var nestInlineWrapperGroups = (items, groups, hyperlinkIndices, revisionOuterWrapperCounts, ancestorsByWrapper) => {
  const nested = [];
  for (const [index, group] of groups.entries()) {
    const slice = nestRevisionAncestors(items.slice(group.start, groups[index + 1]?.start ?? items.length), ancestorsByWrapper, revisionOuterWrapperCounts);
    if (group.stack.length === 0) {
      nested.push(...slice);
      continue;
    }
    const origin = group.origin;
    let outerStack = group.stack;
    if (origin !== undefined) {
      const innerStack = group.stack.slice(origin.stackStart);
      let nestedInsideOrigin = false;
      for (const item of slice) {
        if (nestInsideHyperlink(item, innerStack, origin.hyperlinkIndex, hyperlinkIndices)) {
          nestedInsideOrigin = true;
        }
      }
      if (nestedInsideOrigin) {
        outerStack = group.stack.slice(0, origin.stackStart);
      }
    }
    if (outerStack.length === 0) {
      nested.push(...slice);
      continue;
    }
    nested.push(...nestRevisionAwareInlineWrappers(slice, outerStack, revisionOuterWrapperCounts));
  }
  const coalesced = [];
  for (const item of nested) {
    const previous = coalesced.at(-1);
    if (previous && isRevisionWrapper(previous) && isRevisionWrapper(item) && previous.type === item.type && JSON.stringify(previous.info) === JSON.stringify(item.info) && revisionOuterWrapperCounts.get(previous) === revisionOuterWrapperCounts.get(item)) {
      previous.content.push(...item.content);
      continue;
    }
    coalesced.push(item);
  }
  return coalesced;
};
function extractParagraphContent(originalParagraph, _documentCounts, emptyHyperlinks, textBoxAnchorMarkers, skipLeadingRenderedPageBreak = false, inheritedFormattingOverride, structuredCommentRangeScope) {
  const paragraph = coalesceNoteReferenceOccurrences(originalParagraph);
  const content = [];
  const paragraphStyleContext = inheritedFormattingOverride === undefined && paragraph.type.name === "paragraph" ? savedParagraphRunStyleContext(paragraph) : undefined;
  const formattingContext = inheritedFormattingOverride ?? {
    baseParagraphFormatting: paragraphStyleContext?.baseParagraphFormatting,
    inheritedFormatting: paragraphStyleContext?.paragraphFormatting,
    styleResolver: null
  };
  const sortedEmptyHyperlinks = (emptyHyperlinks ?? []).map((attrs, order) => ({ attrs, order })).toSorted((left, right) => left.attrs.offset - right.attrs.offset || left.order - right.order);
  let nextEmptyHyperlink = 0;
  let leadingRenderedPageBreakPending = skipLeadingRenderedPageBreak;
  const wrapperGroups = [{ start: 0, stack: [] }];
  let wrapperGroupKey = "";
  let currentRun = null;
  let currentMarksKey = null;
  let currentHyperlink = null;
  let currentHyperlinkKey = null;
  let currentTrackedChange;
  const sourceRunOwners = new WeakMap;
  const sourceHyperlinkIndices = new WeakMap;
  const revisionOuterWrapperCounts = new WeakMap;
  const revisionAncestorsByWrapper = new WeakMap;
  const openedComments = new Set(structuredCommentRangeScope?.openedBefore ?? []);
  let precedingTrackedCommentRangeBoundaries;
  const createIndexedHyperlink = (mark) => {
    const hyperlink = createHyperlink(mark);
    const index = expectHyperlinkMarkAttrs(mark)._docxHyperlinkIndex;
    if (typeof index === "number") {
      sourceHyperlinkIndices.set(hyperlink, index);
    }
    return hyperlink;
  };
  const commentLastOffset = new Map;
  let hasInlineSdt = false;
  paragraph.forEach((node, offset) => {
    hasInlineSdt ||= node.type.name === "sdt";
    for (const commentId of getCommentMarkIds(node.marks)) {
      commentLastOffset.set(commentId, offset);
    }
  });
  let structuredCommentLastOffset = structuredCommentRangeScope?.lastOffsetByCommentId ?? new Map;
  if (!structuredCommentRangeScope && hasInlineSdt) {
    const lastOffsetByCommentId = new Map;
    paragraph.descendants((node, offset) => {
      for (const commentId of getCommentMarkIds(node.marks)) {
        lastOffsetByCommentId.set(commentId, offset);
      }
      return true;
    });
    structuredCommentLastOffset = lastOffsetByCommentId;
  }
  const flushCurrentInline = () => {
    if (currentRun) {
      content.push(currentRun);
      currentRun = null;
      currentMarksKey = null;
    }
    if (currentHyperlink) {
      content.push(currentHyperlink);
      currentHyperlink = null;
      currentHyperlinkKey = null;
    }
  };
  const appendDirectRun = (node, run, coalescePlainText = false) => {
    if (currentHyperlink) {
      flushCurrentInline();
    }
    const marksKey = getMarksKey(node.marks.filter((mark) => {
      if (mark.type.name !== RUN_IDENTITY_MARK_NAME)
        return true;
      const { emptyFormatting, preservedAttributes, preserved } = expectRunIdentityMarkAttrs(mark);
      return emptyFormatting !== true || (preservedAttributes?.length ?? 0) > 0 || (preserved?.children?.length ?? 0) > 0;
    }));
    const ownerId = runIdentityId(node);
    const currentOwnerId = currentRun ? sourceRunOwners.get(currentRun) : undefined;
    const currentRunIsPlainText = currentRun?.content.every(isTextLeafContent);
    const joinsOwnedSourceRun = ownerId !== undefined && ownerId === currentOwnerId && currentRun !== null && runsShareProperties(currentRun, run);
    const joinsOrdinaryText = coalescePlainText && currentRun !== null && runsShareProperties(currentRun, run) && currentRunIsPlainText === true && currentMarksKey === marksKey;
    if (currentRun && (joinsOwnedSourceRun || joinsOrdinaryText)) {
      if (joinsOrdinaryText) {
        for (const runContent of run.content) {
          if (runContent.type === "text") {
            appendTextToRun(currentRun, runContent.text);
          } else {
            currentRun.content.push(runContent);
          }
        }
      } else {
        currentRun.content.push(...run.content);
      }
      return;
    }
    if (currentRun) {
      content.push(currentRun);
    }
    currentRun = run;
    currentMarksKey = marksKey;
    rememberSourceRunOwner(run, node, sourceRunOwners);
  };
  const trackedBoundary = (node) => {
    const boundaryInsertionMark = node.marks.find((mark) => mark.type.name === "insertion");
    const boundaryDeletionMark = node.marks.find((mark) => mark.type.name === "deletion");
    const boundaryChangeMark = boundaryDeletionMark ?? boundaryInsertionMark;
    if (!boundaryChangeMark)
      return;
    const changeAttrs = expectTrackedChangeMarkAttrs(boundaryChangeMark);
    const info = {
      id: changeAttrs.revisionId,
      author: changeAttrs.author || "Unknown",
      ...changeAttrs.date ? { date: changeAttrs.date } : {},
      ...changeAttrs.utcDate ? {
        utcDate: {
          attribute: DATE_UTC_ATTRIBUTE,
          value: changeAttrs.utcDate
        }
      } : {},
      ...changeAttrs.initials ? { initials: changeAttrs.initials } : {}
    };
    let type;
    if (boundaryDeletionMark) {
      type = changeAttrs.moveKind === "moveFrom" ? "moveFrom" : "deletion";
    } else {
      type = changeAttrs.moveKind === "moveTo" ? "moveTo" : "insertion";
    }
    const revisionAncestors = enclosingInsertionAncestors({
      insertionMark: boundaryDeletionMark ? boundaryInsertionMark : undefined,
      ancestors: changeAttrs._docxRevisionAncestors ?? [],
      node
    });
    const outerWrapperCount = changeAttrs._docxOuterWrapperCount ?? inlineWrapperStackOf(node).length;
    const trackedChangeKey = `${type}:${JSON.stringify(info)}:${outerWrapperCount}:${JSON.stringify(revisionAncestors)}:${JSON.stringify(changeAttrs._docxResolutionJoins ?? undefined)}`;
    return {
      changeAttrs,
      info,
      key: trackedChangeKey,
      outerWrapperCount,
      revisionAncestors,
      type
    };
  };
  const establishTrackedBoundaryOwner = (node, sourceHost = "revision") => {
    const boundary = trackedBoundary(node);
    if (!boundary)
      return;
    flushCurrentInline();
    const {
      changeAttrs,
      info,
      key,
      outerWrapperCount,
      revisionAncestors,
      type
    } = boundary;
    const linkMark = sourceHost === "indexed-hyperlink" ? node.marks.find((mark) => mark.type.name === "hyperlink") : undefined;
    if (linkMark && currentTrackedChange?.type === "hyperlink" && currentTrackedChange.key === key && currentTrackedChange.hyperlinkKey === getLinkKey(linkMark)) {
      return;
    }
    if (!linkMark && currentTrackedChange?.type === "direct" && currentTrackedChange.key === key) {
      return;
    }
    const hyperlink = linkMark ? createIndexedHyperlink(linkMark) : undefined;
    const wrapper = createTrackedRunWrapper({
      type,
      info,
      ...hyperlink ? { child: hyperlink } : {},
      resolutionJoins: changeAttrs._docxResolutionJoins ?? undefined
    });
    revisionOuterWrapperCounts.set(wrapper, outerWrapperCount);
    revisionAncestorsByWrapper.set(wrapper, revisionAncestors);
    content.push(wrapper);
    if (hyperlink && linkMark) {
      currentTrackedChange = {
        type: "hyperlink",
        key,
        wrapper,
        hyperlink,
        hyperlinkKey: getLinkKey(linkMark)
      };
      return;
    }
    currentTrackedChange = { type: "direct", key, wrapper };
  };
  const syncCommentRanges = (node, offset) => {
    const ownsStructuredCommentCoverage = (node.type.name === "structuredField" && fieldCommentCoverage(expectFieldAttrs(node).fieldKind) === "children" || node.type.name === "sdt") && node.childCount > 0;
    const nodeCommentIds = ownsStructuredCommentCoverage ? getCommentMarkIds(node.child(0).marks) : getCommentMarkIds(node.marks);
    const nodeTrackedBoundary = trackedBoundary(node);
    const sourceCommentRangeBoundaries = precedingTrackedCommentRangeBoundaries;
    const nodeCommentRangeBoundaries = nodeTrackedBoundary?.changeAttrs._docxCommentRangeBoundaries;
    precedingTrackedCommentRangeBoundaries = nodeCommentRangeBoundaries;
    const toClose = [];
    for (const commentId of openedComments) {
      const lastOffset = commentLastOffset.get(commentId) ?? offset;
      if (!nodeCommentIds.has(commentId) && lastOffset <= offset) {
        toClose.push(commentId);
      }
    }
    const toOpen = [];
    for (const commentId of nodeCommentIds) {
      if (!openedComments.has(commentId)) {
        toOpen.push(commentId);
      }
    }
    if (toClose.length === 0 && toOpen.length === 0) {
      return;
    }
    flushCurrentInline();
    for (const commentId of byCommentId(toClose)) {
      const fallbackOwner = nodeTrackedBoundary && currentTrackedChange?.type === "direct" && currentTrackedChange.key === nodeTrackedBoundary.key ? "revision" : "parent";
      const sourceOwnsBoundary = trackedCommentBoundaryOwner({
        boundaries: sourceCommentRangeBoundaries,
        type: "end",
        commentId,
        fallback: fallbackOwner
      }) === "revision";
      const closingBoundaryOwner = currentTrackedChange?.type === "direct" && sourceOwnsBoundary ? currentTrackedChange.wrapper.content : content;
      closingBoundaryOwner.push({ type: "commentRangeEnd", id: commentId });
      openedComments.delete(commentId);
      if (closingBoundaryOwner === content)
        currentTrackedChange = undefined;
    }
    if (currentTrackedChange?.type === "hyperlink") {
      currentTrackedChange = undefined;
    }
    for (const commentId of byCommentId(toOpen)) {
      const owner = trackedCommentBoundaryOwner({
        boundaries: nodeCommentRangeBoundaries,
        type: "start",
        commentId,
        fallback: nodeTrackedBoundary ? "revision" : "parent"
      });
      if (owner === "revision")
        establishTrackedBoundaryOwner(node);
      const openingBoundaryOwner = owner === "revision" && currentTrackedChange ? currentTrackedChange.wrapper.content : content;
      openingBoundaryOwner.push({ type: "commentRangeStart", id: commentId });
      openedComments.add(commentId);
      if (openingBoundaryOwner === content)
        currentTrackedChange = undefined;
    }
  };
  const commentsAfterStructuredNode = (node, offset) => {
    const candidates = new Set(openedComments);
    for (const commentId of getCommentMarkIds(node.marks)) {
      candidates.add(commentId);
    }
    node.descendants((descendant) => {
      for (const commentId of getCommentMarkIds(descendant.marks)) {
        candidates.add(commentId);
      }
      return true;
    });
    const after = new Set;
    for (const commentId of candidates) {
      const lastOffset = structuredCommentLastOffset.get(commentId);
      const paragraphOffsetBase = structuredCommentRangeScope?.paragraphOffsetBase ?? 0;
      if (lastOffset !== undefined && lastOffset >= paragraphOffsetBase + offset + node.nodeSize) {
        after.add(commentId);
      }
    }
    return after;
  };
  const syncStructuredCommentExit = (node, offset) => {
    if (node.type.name !== "structuredField" && node.type.name !== "sdt" || node.childCount === 0) {
      return;
    }
    const finalCommentIds = node.type.name === "sdt" ? commentsAfterStructuredNode(node, offset) : getCommentMarkIds((fieldCommentCoverage(expectFieldAttrs(node).fieldKind) === "field" ? node : node.child(node.childCount - 1)).marks);
    openedComments.clear();
    for (const commentId of finalCommentIds)
      openedComments.add(commentId);
  };
  const flushEmptyHyperlinksThroughOffset = (offset) => {
    while (nextEmptyHyperlink < sortedEmptyHyperlinks.length) {
      const item = sortedEmptyHyperlinks[nextEmptyHyperlink];
      if (!item || item.attrs.offset > offset) {
        break;
      }
      nextEmptyHyperlink += 1;
      flushCurrentInline();
      currentTrackedChange = undefined;
      content.push(createEmptyHyperlink(item.attrs));
    }
  };
  const enterWrapperGroup = (node) => {
    const stack = inlineWrapperStackOf(node);
    const origin = inlineWrapperHyperlinkOriginOf(node);
    const key = [
      inlineWrapperStackKey(stack),
      origin?.hyperlinkIndex ?? "",
      origin?.stackStart ?? ""
    ].join("\x00");
    if (key === wrapperGroupKey) {
      return;
    }
    flushCurrentInline();
    currentTrackedChange = undefined;
    wrapperGroupKey = key;
    wrapperGroups.push({
      start: content.length,
      stack,
      ...origin ? { origin } : {}
    });
  };
  const processInlineNode = (node, offset) => {
    if (node.type.name === "renderedPageBreak" && leadingRenderedPageBreakPending) {
      leadingRenderedPageBreakPending = false;
      return;
    }
    leadingRenderedPageBreakPending = false;
    enterWrapperGroup(node);
    if (node.type.name !== COMMENT_RANGE_BOUNDARY_NODE_NAME && (node.type.name !== "sdt" || node.childCount === 0)) {
      syncCommentRanges(node, offset);
    }
    const linkMark = node.marks.find((mark) => mark.type.name === "hyperlink");
    if (node.type.name === COMMENT_RANGE_BOUNDARY_NODE_NAME) {
      const { marker } = expectCommentRangeBoundaryAttrs(node);
      precedingTrackedCommentRangeBoundaries = trackedBoundary(node)?.changeAttrs._docxCommentRangeBoundaries;
      const tracked = node.marks.some((mark) => mark.type.name === "insertion" || mark.type.name === "deletion");
      if (tracked) {
        flushCurrentInline();
        establishTrackedBoundaryOwner(node, "indexed-hyperlink");
        if (currentTrackedChange?.type === "hyperlink") {
          currentTrackedChange.hyperlink.children.push(marker);
        } else if (currentTrackedChange) {
          currentTrackedChange.wrapper.content.push(marker);
        } else {
          content.push(marker);
        }
      } else if (linkMark) {
        currentTrackedChange = undefined;
        const linkKey = getLinkKey(linkMark);
        if (!currentHyperlink || currentHyperlinkKey !== linkKey) {
          flushCurrentInline();
          currentHyperlink = createIndexedHyperlink(linkMark);
          currentHyperlinkKey = linkKey;
        }
        currentHyperlink.children.push(marker);
      } else {
        flushCurrentInline();
        currentTrackedChange = undefined;
        content.push(marker);
      }
      if (marker.type === "commentRangeStart") {
        openedComments.add(marker.id);
      } else {
        openedComments.delete(marker.id);
      }
      return;
    }
    if (node.type.name === "commentReference") {
      establishTrackedBoundaryOwner(node, "indexed-hyperlink");
      const reference = {
        type: "commentReference",
        id: expectCommentReferenceAttrs(node).commentId
      };
      const tracked = node.marks.some((mark) => mark.type.name === "insertion" || mark.type.name === "deletion");
      if (tracked && currentTrackedChange) {
        flushCurrentInline();
        if (currentTrackedChange.type === "hyperlink") {
          currentTrackedChange.hyperlink.children.push(reference);
        } else {
          currentTrackedChange.wrapper.content.push(reference);
        }
      } else if (linkMark && !tracked) {
        currentTrackedChange = undefined;
        const linkKey = getLinkKey(linkMark);
        if (!currentHyperlink || currentHyperlinkKey !== linkKey) {
          flushCurrentInline();
          currentHyperlink = createIndexedHyperlink(linkMark);
          currentHyperlinkKey = linkKey;
        }
        currentHyperlink.children.push(reference);
      } else {
        flushCurrentInline();
        currentTrackedChange = undefined;
        content.push(reference);
      }
      return;
    }
    if (node.type.name === MOVE_RANGE_BOUNDARY_NODE_NAME) {
      const marker = { ...expectMoveRangeBoundaryAttrs(node) };
      const tracked = node.marks.some((mark) => mark.type.name === "insertion" || mark.type.name === "deletion");
      if (linkMark && !isHyperlinkContent(marker)) {
        panic("A linked move boundary is not admitted by its hyperlink.");
      }
      if (tracked) {
        establishTrackedBoundaryOwner(node, "indexed-hyperlink");
        if (currentTrackedChange?.type === "hyperlink") {
          currentTrackedChange.hyperlink.children.push(marker);
        } else if (currentTrackedChange) {
          currentTrackedChange.wrapper.content.push(marker);
        } else {
          content.push(marker);
        }
      } else if (linkMark) {
        currentTrackedChange = undefined;
        const linkKey = getLinkKey(linkMark);
        if (!currentHyperlink || currentHyperlinkKey !== linkKey) {
          flushCurrentInline();
          currentHyperlink = createIndexedHyperlink(linkMark);
          currentHyperlinkKey = linkKey;
        }
        currentHyperlink.children.push(marker);
      } else {
        flushCurrentInline();
        currentTrackedChange = undefined;
        content.push(marker);
      }
      return;
    }
    if (node.type.name === RANGE_ANCHOR_NODE_NAME) {
      const { markers } = expectRangeAnchorAttrs(node);
      const copies = markers.map((marker) => ({ ...marker }));
      if (linkMark && !markers.every(isHyperlinkContent)) {
        panic("A linked range anchor must contain boundaries its hyperlink admits.");
      }
      const tracked = node.marks.some((mark) => mark.type.name === "insertion" || mark.type.name === "deletion");
      if (tracked) {
        establishTrackedBoundaryOwner(node, "indexed-hyperlink");
        if (currentTrackedChange?.type === "hyperlink") {
          currentTrackedChange.hyperlink.children.push(...copies);
        } else if (currentTrackedChange) {
          currentTrackedChange.wrapper.content.push(...copies);
        } else {
          content.push(...copies);
        }
      } else if (linkMark) {
        currentTrackedChange = undefined;
        const linkKey = getLinkKey(linkMark);
        if (!currentHyperlink || currentHyperlinkKey !== linkKey) {
          flushCurrentInline();
          currentHyperlink = createIndexedHyperlink(linkMark);
          currentHyperlinkKey = linkKey;
        }
        currentHyperlink.children.push(...copies);
      } else {
        flushCurrentInline();
        currentTrackedChange = undefined;
        content.push(...copies);
      }
      return;
    }
    const noteRefMark = node.marks.find((m) => m.type.name === "footnoteRef");
    const insertionMark = node.marks.find((m) => m.type.name === "insertion");
    const deletionMark = node.marks.find((m) => m.type.name === "deletion");
    if (!insertionMark && !deletionMark) {
      currentTrackedChange = undefined;
    }
    let anchorRun;
    if (node.type.name === "textBoxAnchor") {
      if (!textBoxAnchorMarkers) {
        flushCurrentInline();
        currentTrackedChange = undefined;
        return;
      }
      const { anchorId, _docxRunFormatting: carried } = expectTextBoxAnchorAttrs(node);
      if (textBoxAnchorMarkers.has(anchorId)) {
        flushCurrentInline();
        currentTrackedChange = undefined;
        return;
      }
      const anchorSlot = {
        type: "preservedXml",
        xml: "",
        text: ""
      };
      const marker = { type: "run", content: [anchorSlot] };
      if (carried === undefined) {
        const formatting = getAtomRunFormattingFromMarks(node.marks, formattingContext);
        if (formatting) {
          marker.formatting = formatting;
        }
      } else if (Object.keys(carried).length > 0) {
        marker.formatting = structuredClone(carried);
      }
      restoreRunRecord(marker, node.marks);
      textBoxAnchorMarkers.set(anchorId, marker);
      anchorRun = marker;
    }
    if (insertionMark || deletionMark) {
      flushCurrentInline();
      const deletionLayer = deletionMark ? trackedRevisionLayerOf(deletionMark, node) : undefined;
      const insertionAttrs = insertionMark ? expectTrackedChangeMarkAttrs(insertionMark) : undefined;
      const insertionIsNestedInDeletion = deletionLayer !== undefined && insertionAttrs?._docxRevisionAncestors?.some(({ revisionId, type }) => revisionId === deletionLayer.revisionId && type === deletionLayer.type) === true;
      const changeMark = insertionIsNestedInDeletion && insertionMark ? insertionMark : deletionMark ?? insertionMark;
      if (!changeMark) {
        return;
      }
      const changeAttrs = expectTrackedChangeMarkAttrs(changeMark);
      const runFormattingContext = changeMark === deletionMark && changeAttrs._historicalFormatting ? {
        ...formattingContext,
        inheritedFormatting: formattingContext.baseParagraphFormatting ?? formattingContext.inheritedFormatting
      } : formattingContext;
      const revisionAncestors = enclosingInsertionAncestors({
        insertionMark: changeMark === deletionMark ? insertionMark : undefined,
        ancestors: changeAttrs._docxRevisionAncestors ?? [],
        node
      });
      const otherMarks = node.marks.filter((m) => m.type.name !== "insertion" && m.type.name !== "deletion");
      const info = {
        id: changeAttrs.revisionId,
        author: changeAttrs.author || "Unknown"
      };
      if (changeAttrs.date) {
        info.date = changeAttrs.date;
      }
      if (changeAttrs.utcDate) {
        info.utcDate = {
          attribute: DATE_UTC_ATTRIBUTE,
          value: changeAttrs.utcDate
        };
      }
      if (changeAttrs.initials) {
        info.initials = changeAttrs.initials;
      }
      let type;
      if (changeMark === insertionMark) {
        type = changeAttrs.moveKind === "moveTo" ? "moveTo" : "insertion";
      } else {
        type = changeAttrs.moveKind === "moveFrom" ? "moveFrom" : "deletion";
      }
      const outerWrapperCount = changeAttrs._docxOuterWrapperCount ?? inlineWrapperStackOf(node).length;
      const trackedChangeKey = `${type}:${JSON.stringify(info)}:${outerWrapperCount}:${JSON.stringify(revisionAncestors)}:${JSON.stringify(changeAttrs._docxResolutionJoins ?? undefined)}`;
      if (linkMark) {
        const linkKey = getLinkKey(linkMark);
        if (!currentTrackedChange || currentTrackedChange.type !== "hyperlink" || currentTrackedChange.key !== trackedChangeKey || currentTrackedChange.hyperlinkKey !== linkKey) {
          const hyperlink = createIndexedHyperlink(linkMark);
          const wrapper = createTrackedRunWrapper({
            type,
            info,
            child: hyperlink,
            resolutionJoins: changeAttrs._docxResolutionJoins ?? undefined
          });
          revisionOuterWrapperCounts.set(wrapper, outerWrapperCount);
          revisionAncestorsByWrapper.set(wrapper, revisionAncestors);
          content.push(wrapper);
          currentTrackedChange = {
            type: "hyperlink",
            key: trackedChangeKey,
            wrapper,
            hyperlink,
            hyperlinkKey: linkKey
          };
        }
        if (currentTrackedChange.type !== "hyperlink") {
          panic("A tracked hyperlink lost its serialization parent");
        }
        if (node.type.name === "bookmarkBoundary") {
          addNodeToHyperlink({
            ...formattingContext,
            hyperlink: currentTrackedChange.hyperlink,
            node,
            sourceRunOwners
          });
          return;
        }
        if (isInlineLevelPreservedXml(node)) {
          currentTrackedChange.hyperlink.children.push(createPreservedInline(node));
          return;
        }
        const run = anchorRun ?? createTrackedChangeRun({
          ...runFormattingContext,
          marks: otherMarks,
          node
        });
        if (run) {
          appendRunToHyperlink(currentTrackedChange.hyperlink, run, node, sourceRunOwners);
        }
        return;
      }
      if (!currentTrackedChange || currentTrackedChange.type !== "direct" || currentTrackedChange.key !== trackedChangeKey) {
        const wrapper = createTrackedRunWrapper({
          type,
          info,
          resolutionJoins: changeAttrs._docxResolutionJoins ?? undefined
        });
        revisionOuterWrapperCounts.set(wrapper, outerWrapperCount);
        revisionAncestorsByWrapper.set(wrapper, revisionAncestors);
        content.push(wrapper);
        currentTrackedChange = {
          type: "direct",
          key: trackedChangeKey,
          wrapper
        };
      }
      if (node.type.name === "bookmarkBoundary") {
        currentTrackedChange.wrapper.content.push(bookmarkMarkerFromAttrs(expectBookmarkBoundaryAttrs(node)));
        return;
      }
      if (node.type.name === "field" || node.type.name === "structuredField") {
        currentTrackedChange.wrapper.content.push(createFieldFromNode(node, {
          ...formattingContext,
          marks: otherMarks,
          textBoxAnchorMarkers
        }));
        return;
      }
      if (node.type.name === "math") {
        currentTrackedChange.wrapper.content.push(createMathFromNode(node));
        return;
      }
      if (isInlineLevelPreservedXml(node)) {
        currentTrackedChange.wrapper.content.push(createPreservedInline(node));
        return;
      }
      const run = anchorRun ?? createTrackedChangeRun({
        ...runFormattingContext,
        marks: otherMarks,
        node
      });
      if (run) {
        appendRunToTrackedWrapper(currentTrackedChange.wrapper, run, node, sourceRunOwners);
      }
      return;
    }
    const ownedRun = linkMark ? null : anchorRun ?? (runIdentityId(node) === undefined ? null : createTrackedChangeRun({
      ...formattingContext,
      marks: node.marks,
      node
    }));
    if (ownedRun) {
      appendDirectRun(node, ownedRun, node.isText);
      return;
    }
    if (noteRefMark && !linkMark) {
      flushCurrentInline();
      content.push(createNoteReferenceRun(noteRefMark, node.marks, formattingContext));
      return;
    }
    const fieldUnderLink = node.type.name === "field" || node.type.name === "structuredField";
    if (linkMark && fieldUnderLink) {
      const field = createFieldFromNode(node, {
        ...formattingContext,
        marks: node.marks,
        textBoxAnchorMarkers
      });
      if (field.type === "complexField") {
        const linkKey = getLinkKey(linkMark);
        if (!currentHyperlink || currentHyperlinkKey !== linkKey) {
          flushCurrentInline();
          currentHyperlink = createIndexedHyperlink(linkMark);
          currentHyperlinkKey = linkKey;
        }
        currentHyperlink.children.push(field);
        syncStructuredCommentExit(node, offset);
        return;
      }
    }
    if (linkMark && !fieldUnderLink) {
      const linkKey = getLinkKey(linkMark);
      if (currentHyperlink && currentHyperlinkKey === linkKey) {} else {
        flushCurrentInline();
        currentHyperlink = createIndexedHyperlink(linkMark);
        currentHyperlinkKey = linkKey;
      }
      if (anchorRun) {
        appendRunToHyperlink(currentHyperlink, anchorRun, node, sourceRunOwners);
      } else {
        addNodeToHyperlink({
          ...formattingContext,
          hyperlink: currentHyperlink,
          node,
          sourceRunOwners
        });
      }
      return;
    }
    if (currentHyperlink) {
      flushCurrentInline();
    }
    if (node.type.name === "bookmarkBoundary") {
      flushCurrentInline();
      content.push(bookmarkMarkerFromAttrs(expectBookmarkBoundaryAttrs(node)));
    } else if (node.isText) {
      appendDirectRun(node, createRunFromText({
        ...formattingContext,
        marks: node.marks,
        text: node.text || ""
      }), true);
    } else if (node.type.name === "pageBreakRun") {
      const { clear } = expectPageBreakRunAttrs(node);
      appendDirectRun(node, createPageBreakCarrierRun({
        ...formattingContext,
        clear,
        marks: node.marks
      }));
    } else if (node.type.name === "noteMarker") {
      flushCurrentInline();
      appendDirectRun(node, createNoteMarkerRun({ node, marks: node.marks, formattingContext }));
    } else if (node.type.name === "symbol") {
      flushCurrentInline();
      content.push(createSymbolRun(node, node.marks, formattingContext));
    } else if (node.type.name === "preservedXml") {
      flushCurrentInline();
      content.push(isInlineLevelPreservedXml(node) ? createPreservedInline(node) : createPreservedXmlRun(node, node.marks, formattingContext));
    } else if (node.type.name === "hardBreak") {
      flushCurrentInline();
      content.push(createBreakRun(expectHardBreakAttrs(node), node.marks, formattingContext));
    } else if (node.type.name === "image") {
      flushCurrentInline();
      content.push(createImageRun(node));
    } else if (node.type.name === "shape") {
      flushCurrentInline();
      content.push(createShapeRun(node));
    } else if (node.type.name === "tab") {
      flushCurrentInline();
      content.push(createTabRun(node, node.marks, formattingContext));
    } else if (node.type.name === "renderedPageBreak") {
      flushCurrentInline();
      content.push(createRenderedPageBreakRun());
    } else if (node.type.name === "field" || node.type.name === "structuredField") {
      flushCurrentInline();
      content.push(createFieldFromNode(node, {
        ...formattingContext,
        marks: node.marks,
        textBoxAnchorMarkers
      }));
      syncStructuredCommentExit(node, offset);
    } else if (node.type.name === "sdt") {
      flushCurrentInline();
      content.push(createInlineSdtFromNode({
        node,
        paragraphOffsetBase: (structuredCommentRangeScope?.paragraphOffsetBase ?? 0) + offset + 1,
        lastOffsetByCommentId: structuredCommentLastOffset,
        ...textBoxAnchorMarkers === undefined ? {} : { textBoxAnchorMarkers },
        formattingContext,
        openedBefore: openedComments,
        openedAfter: commentsAfterStructuredNode(node, offset)
      }));
      syncStructuredCommentExit(node, offset);
    } else if (node.type.name === "math") {
      flushCurrentInline();
      content.push(createMathFromNode(node));
    }
  };
  paragraph.forEach((node, offset) => {
    flushEmptyHyperlinksThroughOffset(offset);
    if (node.isText && node.text) {
      let consumed = 0;
      const textEndOffset = offset + node.nodeSize;
      while (nextEmptyHyperlink < sortedEmptyHyperlinks.length) {
        const item = sortedEmptyHyperlinks[nextEmptyHyperlink];
        if (!item || item.attrs.offset >= textEndOffset) {
          break;
        }
        const splitOffset = Math.max(item.attrs.offset - offset, consumed);
        const segment = node.text.slice(consumed, splitOffset);
        if (segment) {
          processInlineNode(node.type.schema.text(segment, node.marks), offset);
        }
        flushCurrentInline();
        content.push(createEmptyHyperlink(item.attrs));
        nextEmptyHyperlink += 1;
        consumed = splitOffset;
      }
      const remainder = node.text.slice(consumed);
      if (remainder) {
        processInlineNode(node.type.schema.text(remainder, node.marks), offset);
      }
      return;
    }
    processInlineNode(node, offset);
  });
  flushEmptyHyperlinksThroughOffset(Number.POSITIVE_INFINITY);
  flushCurrentInline();
  for (const commentId of byCommentId(openedComments)) {
    if (structuredCommentRangeScope?.openedAfter.has(commentId)) {
      continue;
    }
    const closingBoundaryOwner = currentTrackedChange?.type === "direct" && trackedCommentBoundaryOwner({
      boundaries: precedingTrackedCommentRangeBoundaries,
      type: "end",
      commentId,
      fallback: "parent"
    }) === "revision" ? currentTrackedChange.wrapper.content : content;
    closingBoundaryOwner.push({ type: "commentRangeEnd", id: commentId });
  }
  return nestInlineWrapperGroups(content, wrapperGroups, sourceHyperlinkIndices, revisionOuterWrapperCounts, revisionAncestorsByWrapper);
}
function createTrackedChangeRun({
  baseParagraphFormatting,
  inheritedFormatting,
  marks,
  node,
  styleResolver
}) {
  const formattingContext = {
    baseParagraphFormatting,
    inheritedFormatting,
    styleResolver
  };
  const noteRefMark = marks.find((mark) => mark.type.name === "footnoteRef");
  let run = null;
  if (noteRefMark) {
    run = createNoteReferenceRun(noteRefMark, marks, formattingContext);
  } else if (node.isText) {
    const formatting = marksToTextFormatting(marks, formattingContext);
    run = {
      type: "run",
      content: node.text ? textLeafRunContent(node.text, marks) : [],
      ...Object.keys(formatting).length > 0 ? { formatting } : {}
    };
    restoreRunRecord(run, marks);
  } else if (node.type.name === "symbol") {
    run = createSymbolRun(node, marks, formattingContext);
  } else if (node.type.name === "noteMarker") {
    run = createNoteMarkerRun({ node, marks, formattingContext });
  } else if (node.type.name === "preservedXml") {
    run = createPreservedXmlRun(node, marks, formattingContext);
  } else if (node.type.name === "hardBreak") {
    run = createBreakRun(expectHardBreakAttrs(node), marks, formattingContext);
  } else if (node.type.name === "pageBreakRun") {
    const { clear } = expectPageBreakRunAttrs(node);
    run = createPageBreakCarrierRun({ ...formattingContext, clear, marks });
  } else if (node.type.name === "image") {
    run = createImageRun(node);
  } else if (node.type.name === "shape") {
    run = createShapeRun(node);
  } else if (node.type.name === "tab") {
    run = createTabRun(node, marks, formattingContext);
  } else if (node.type.name === "renderedPageBreak") {
    run = createRenderedPageBreakRun();
  }
  if (!run || runIdentityId(node) === undefined) {
    return run;
  }
  if (node.type.name === "image" || node.type.name === "shape" || node.type.name === "renderedPageBreak") {
    const formatting = getRunFormattingFromMarks(marks, formattingContext);
    if (formatting) {
      run.formatting = formatting;
    }
    restoreRunRecord(run, marks);
  }
  return run;
}
function createEmptyHyperlink(attrs) {
  const hyperlink = { type: "hyperlink", children: [] };
  if (attrs.href !== undefined) {
    hyperlink.href = attrs.href;
  }
  if (attrs.anchor !== undefined) {
    hyperlink.anchor = attrs.anchor;
  }
  if (attrs.tooltip !== undefined) {
    hyperlink.tooltip = attrs.tooltip;
  }
  if (attrs.rId !== undefined) {
    hyperlink.rId = attrs.rId;
  }
  if (attrs.target !== undefined) {
    hyperlink.target = attrs.target;
  }
  if (attrs.history !== undefined) {
    hyperlink.history = attrs.history;
  }
  if (attrs.docLocation !== undefined) {
    hyperlink.docLocation = attrs.docLocation;
  }
  for (const stack of attrs._docxEmptyWrapperStacks ?? []) {
    hyperlink.children.push(nestInlineWrappers(stack, []));
  }
  return hyperlink;
}
function getCommentMarkIds(marks) {
  const commentIds = new Set;
  for (const mark of marks) {
    if (mark.type.name !== "comment")
      continue;
    const attrs = expectCommentMarkAttrs(mark);
    if (attrs.point !== true)
      commentIds.add(attrs.commentId);
  }
  return commentIds;
}
function buildDocumentTrackedChangeCounts(pmDoc) {
  const insertionById = new Map;
  const deletionById = new Map;
  pmDoc.descendants((node) => {
    const insertionMark = node.marks.find((m) => m.type.name === "insertion");
    const deletionMark = node.marks.find((m) => m.type.name === "deletion");
    if (insertionMark) {
      const { revisionId } = expectTrackedChangeMarkAttrs(insertionMark);
      insertionById.set(revisionId, (insertionById.get(revisionId) ?? 0) + 1);
    }
    if (deletionMark) {
      const { revisionId } = expectTrackedChangeMarkAttrs(deletionMark);
      deletionById.set(revisionId, (deletionById.get(revisionId) ?? 0) + 1);
    }
  });
  return { insertionById, deletionById };
}
function getLinkKey(mark) {
  return JSON.stringify(expectHyperlinkMarkAttrs(mark));
}
function getMarksKey(marks) {
  const nonLinkMarks = marks.filter((m) => m.type.name !== "hyperlink" && m.type.name !== HYPHEN_ELEMENT_MARK_NAME);
  if (nonLinkMarks.length === 0) {
    return "";
  }
  return nonLinkMarks.map((m) => `${m.type.name}:${JSON.stringify(m.attrs)}`).toSorted().join("|");
}
function createHyperlink(linkMark) {
  const attrs = expectHyperlinkMarkAttrs(linkMark);
  const href = attrs.href;
  const metadata = {
    ...attrs.tooltip === undefined ? {} : { tooltip: attrs.tooltip },
    ...attrs.target === undefined ? {} : { target: attrs.target },
    ...attrs.history === undefined ? {} : { history: attrs.history },
    ...attrs.docLocation === undefined ? {} : { docLocation: attrs.docLocation }
  };
  if (href.startsWith("#")) {
    return {
      type: "hyperlink",
      anchor: href.slice(1),
      ...metadata,
      children: []
    };
  }
  const hyperlink = {
    type: "hyperlink",
    href,
    ...attrs.anchor === undefined ? {} : { anchor: attrs.anchor },
    ...metadata,
    children: []
  };
  if (attrs.rId) {
    hyperlink.rId = attrs.rId;
  }
  return hyperlink;
}
function addNodeToHyperlink({
  baseParagraphFormatting,
  hyperlink,
  inheritedFormatting,
  node,
  sourceRunOwners,
  styleResolver
}) {
  if (node.type.name === "bookmarkBoundary") {
    hyperlink.children.push(bookmarkMarkerFromAttrs(expectBookmarkBoundaryAttrs(node)));
    return;
  }
  const formattingContext = {
    baseParagraphFormatting,
    inheritedFormatting,
    styleResolver
  };
  const nonLinkMarks = node.marks.filter((mark) => mark.type.name !== "hyperlink");
  const ownedRun = runIdentityId(node) === undefined ? null : createTrackedChangeRun({
    ...formattingContext,
    marks: nonLinkMarks,
    node
  });
  if (ownedRun) {
    appendRunToHyperlink(hyperlink, ownedRun, node, sourceRunOwners);
    return;
  }
  const noteRefMark = node.marks.find((m) => m.type.name === "footnoteRef");
  if (noteRefMark) {
    hyperlink.children.push(createNoteReferenceRun(noteRefMark, node.marks, {
      baseParagraphFormatting,
      inheritedFormatting,
      styleResolver
    }));
    return;
  }
  if (node.isText && node.text) {
    const run = createRunFromText({
      baseParagraphFormatting,
      inheritedFormatting,
      marks: nonLinkMarks,
      styleResolver,
      text: node.text
    });
    hyperlink.children.push(run);
    return;
  }
  if (node.type.name === "noteMarker") {
    hyperlink.children.push(createNoteMarkerRun({ node, marks: nonLinkMarks, formattingContext }));
    return;
  }
  if (node.type.name === "symbol") {
    hyperlink.children.push(createSymbolRun(node, nonLinkMarks, {
      baseParagraphFormatting,
      inheritedFormatting,
      styleResolver
    }));
    return;
  }
  if (node.type.name === "preservedXml") {
    hyperlink.children.push(isInlineLevelPreservedXml(node) ? createPreservedInline(node) : createPreservedXmlRun(node, nonLinkMarks, {
      baseParagraphFormatting,
      inheritedFormatting,
      styleResolver
    }));
    return;
  }
  if (node.type.name === "hardBreak") {
    hyperlink.children.push(createBreakRun(expectHardBreakAttrs(node), nonLinkMarks, {
      baseParagraphFormatting,
      inheritedFormatting,
      styleResolver
    }));
    return;
  }
  if (node.type.name === "pageBreakRun") {
    const { clear } = expectPageBreakRunAttrs(node);
    hyperlink.children.push(createPageBreakCarrierRun({
      ...formattingContext,
      clear,
      marks: nonLinkMarks
    }));
    return;
  }
  if (node.type.name === "tab") {
    hyperlink.children.push(createTabRun(node, nonLinkMarks, {
      baseParagraphFormatting,
      inheritedFormatting,
      styleResolver
    }));
    return;
  }
  if (node.type.name === "renderedPageBreak") {
    hyperlink.children.push(createRenderedPageBreakRun());
    return;
  }
  if (node.type.name === "image") {
    hyperlink.children.push(createImageRun(node));
    return;
  }
  if (node.type.name === "shape") {
    hyperlink.children.push(createShapeRun(node));
  }
}
function getNoteReferenceVertAlign(noteAttrs, marks) {
  if (marks.some((mark) => mark.type.name === "subscript")) {
    return "subscript";
  }
  if (marks.some((mark) => mark.type.name === "superscript")) {
    return "superscript";
  }
  if (noteAttrs.vertAlign === "baseline" || noteAttrs.vertAlign === "superscript") {
    return noteAttrs.vertAlign;
  }
  return;
}
function createNoteReferenceRun(noteRefMark, marks, formattingContext) {
  const noteAttrs = expectFootnoteRefMarkAttrs(noteRefMark);
  const noteType = noteAttrs.noteType === "endnote" ? "endnoteRef" : "footnoteRef";
  const noteId = typeof noteAttrs.id === "string" ? Number.parseInt(noteAttrs.id, 10) || 0 : noteAttrs.id;
  const noteRef = {
    type: noteType,
    id: noteId
  };
  if (noteAttrs.customMarkFollows !== undefined) {
    noteRef.customMarkFollows = noteAttrs.customMarkFollows;
  }
  const run = {
    type: "run",
    content: [noteRef]
  };
  const formatting = getAtomRunFormattingFromMarks(marks, formattingContext);
  const vertAlign = getNoteReferenceVertAlign(noteAttrs, marks);
  if (formatting) {
    run.formatting = formatting;
  }
  if (vertAlign && formatting?.vertAlign === undefined && formatting?.styleId === undefined) {
    run.formatting = { ...formatting, vertAlign };
  }
  restoreRunRecord(run, marks);
  return run;
}
function textLeafRunContent(text, marks) {
  if (marks.some(({ type }) => type.name === HYPHEN_ELEMENT_MARK_NAME)) {
    return hyphenElementRunContent(text);
  }
  return [{ type: "text", text }];
}
function isTextLeafContent(content) {
  return content.type === "text" || content.type === "softHyphen" || content.type === "noBreakHyphen";
}
function createRunFromText({
  baseParagraphFormatting,
  inheritedFormatting,
  marks,
  styleResolver,
  text
}) {
  const formatting = getRunFormattingFromMarks(marks, {
    baseParagraphFormatting,
    inheritedFormatting,
    styleResolver
  });
  const run = { type: "run", content: textLeafRunContent(text, marks) };
  if (formatting) {
    run.formatting = formatting;
  }
  restoreRunRecord(run, marks);
  return run;
}
function createSymbolRun(node, marks, formattingContext) {
  const { font, char } = expectSymbolAttrs(node);
  const symbolContent = { type: "symbol", font, char };
  const run = { type: "run", content: [symbolContent] };
  const formatting = getAtomRunFormattingFromMarks(marks, formattingContext);
  if (formatting) {
    run.formatting = formatting;
  }
  restoreRunRecord(run, marks);
  return run;
}
var isInlineLevelPreservedXml = (node) => node.type.name === "preservedXml" && expectPreservedXmlAttrs(node).level === PRESERVED_XML_LEVELS.inline;
var createPreservedInline = (node) => {
  const { xml, text, foldedListNumber } = expectPreservedXmlAttrs(node);
  return foldedListNumber ? { type: "preservedInline", xml, text, foldedListNumber } : { type: "preservedInline", xml, text };
};
var createNoteMarkerRun = ({
  node,
  marks,
  formattingContext
}) => {
  const { kind } = expectNoteMarkerAttrs(node);
  const run = { type: "run", content: [{ type: "noteMarker", kind }] };
  const formatting = getAtomRunFormattingFromMarks(marks, formattingContext);
  if (formatting)
    run.formatting = formatting;
  restoreRunRecord(run, marks);
  return run;
};
function createPreservedXmlRun(node, marks, formattingContext) {
  const { xml, text } = expectPreservedXmlAttrs(node);
  const run = {
    type: "run",
    content: [{ type: "preservedXml", xml, text }]
  };
  const formatting = getAtomRunFormattingFromMarks(marks, formattingContext);
  if (formatting) {
    run.formatting = formatting;
  }
  restoreRunRecord(run, marks);
  return run;
}
function restoreRunRecord(run, marks) {
  const changeMark = marks.find((mark) => mark.type.name === "runPropertyChange");
  if (changeMark) {
    const { changes } = expectRunPropertyChangeMarkAttrs(changeMark);
    if (changes.length > 0) {
      run.propertyChanges = [...changes];
    }
  }
  const identityMark = marks.find((mark) => mark.type.name === RUN_IDENTITY_MARK_NAME);
  if (!identityMark) {
    return;
  }
  const { preservedAttributes, preserved, emptyFormatting } = expectRunIdentityMarkAttrs(identityMark);
  if (preservedAttributes && preservedAttributes.length > 0) {
    run.preservedAttributes = preservedAttributes.map(({ namespace, name, value }) => namespace === undefined ? { name, value } : { namespace, name, value });
  }
  if (preserved && (preserved.children?.length ?? 0) > 0) {
    run.formatting = { ...run.formatting, preserved };
  }
  if (emptyFormatting && run.formatting === undefined) {
    run.formatting = {};
  }
}
function getRunFormattingFromMarks(marks, options) {
  if (!marks || marks.length === 0 && !options) {
    return;
  }
  const formatting = marksToTextFormatting(marks, options);
  return Object.keys(formatting).length > 0 ? formatting : undefined;
}
function getAtomRunFormattingFromMarks(marks, options) {
  if (!marks?.some(({ type }) => RUN_FORMATTING_MARK_NAMES.has(type.name))) {
    return;
  }
  return getRunFormattingFromMarks(marks, options);
}
function appendTextToRun(run, text) {
  const lastContent = run.content.at(-1);
  if (lastContent && lastContent.type === "text") {
    lastContent.text += text;
  } else {
    run.content.push({ type: "text", text });
  }
}
function runsShareProperties(left, right) {
  return canonicalJson({
    formatting: left.formatting,
    propertyChanges: left.propertyChanges
  }) === canonicalJson({
    formatting: right.formatting,
    propertyChanges: right.propertyChanges
  });
}
function runIdentityId(node) {
  const mark = node.marks.find(({ type }) => type.name === RUN_IDENTITY_MARK_NAME);
  return mark ? expectRunIdentityMarkAttrs(mark).id : undefined;
}
function canJoinOwnedRuns(previous, run, node, sourceRunOwners) {
  if (!previous || !runsShareProperties(previous, run)) {
    return false;
  }
  const ownerId = runIdentityId(node);
  return ownerId !== undefined && sourceRunOwners.get(previous) === ownerId;
}
function rememberSourceRunOwner(run, node, sourceRunOwners) {
  const ownerId = runIdentityId(node);
  if (ownerId !== undefined) {
    sourceRunOwners.set(run, ownerId);
  }
}
function appendRunToTrackedWrapper(wrapper, run, node, sourceRunOwners) {
  const previous = wrapper.content.at(-1);
  if (previous?.type === "run" && canJoinOwnedRuns(previous, run, node, sourceRunOwners)) {
    previous.content.push(...run.content);
    return;
  }
  wrapper.content.push(run);
  rememberSourceRunOwner(run, node, sourceRunOwners);
}
function appendRunToHyperlink(hyperlink, run, node, sourceRunOwners) {
  const previous = hyperlink.children.at(-1);
  if (previous?.type === "run" && canJoinOwnedRuns(previous, run, node, sourceRunOwners)) {
    previous.content.push(...run.content);
    return;
  }
  hyperlink.children.push(run);
  rememberSourceRunOwner(run, node, sourceRunOwners);
}
function createPageBreakCarrierRun({
  baseParagraphFormatting,
  clear,
  inheritedFormatting,
  marks,
  styleResolver
}) {
  const run = {
    type: "run",
    content: [
      {
        type: "break",
        breakType: "page",
        ...clear !== undefined ? { clear } : {}
      }
    ]
  };
  const formatting = getAtomRunFormattingFromMarks(marks, {
    baseParagraphFormatting,
    inheritedFormatting,
    styleResolver
  });
  if (formatting) {
    run.formatting = formatting;
  }
  if (marks) {
    restoreRunRecord(run, marks);
  }
  return run;
}
function createBreakRun(attrs, marks, formattingContext) {
  const breakContent = attrs.sourceElement === "cr" ? { type: "break", sourceElement: "cr" } : {
    type: "break",
    ...attrs.sourceElement !== undefined ? { sourceElement: attrs.sourceElement } : {},
    ...attrs.breakType !== undefined ? { breakType: attrs.breakType } : {},
    ...attrs.clear !== undefined ? { clear: attrs.clear } : {}
  };
  const run = {
    type: "run",
    content: [breakContent]
  };
  const formatting = getAtomRunFormattingFromMarks(marks, formattingContext);
  if (formatting) {
    run.formatting = formatting;
  }
  if (marks) {
    restoreRunRecord(run, marks);
  }
  return run;
}
function createRenderedPageBreakRun() {
  return {
    type: "run",
    content: [{ type: "renderedPageBreak" }]
  };
}
function createTabRun(node, marks, formattingContext) {
  const { positional } = expectTabAttrs(node);
  const tabContent = {
    type: "tab",
    ...positional ? { positional } : {}
  };
  const run = {
    type: "run",
    content: [tabContent]
  };
  const formatting = getAtomRunFormattingFromMarks(marks, formattingContext);
  if (formatting) {
    run.formatting = formatting;
  }
  if (marks) {
    restoreRunRecord(run, marks);
  }
  return run;
}
var FIELD_WIDE_MARK_NAMES = new Set([
  "comment",
  "deletion",
  "insertion",
  "moveFrom",
  "moveTo"
]);
var withoutTheFieldsOwnMarks = (node) => {
  if (node.marks.length === 0)
    return node;
  const children = [];
  node.forEach((child) => {
    children.push(child.mark(child.marks.filter((mark) => !FIELD_WIDE_MARK_NAMES.has(mark.type.name) || !mark.isInSet(node.marks))));
  });
  return recreateProseNodeWithParagraphPropertySource(node, {
    content: Fragment.fromArray(children)
  });
};
function createFieldFromNode(node, {
  baseParagraphFormatting,
  inheritedFormatting,
  marks,
  styleResolver,
  textBoxAnchorMarkers
}) {
  const attrs = expectFieldAttrs(node);
  const formatting = marks && marks.length > 0 ? marksToTextFormatting(marks, {
    baseParagraphFormatting,
    inheritedFormatting,
    styleResolver
  }) : undefined;
  const fieldFormattingContext = {
    baseParagraphFormatting,
    inheritedFormatting,
    styleResolver: styleResolver ?? null
  };
  const extractedContent = extractParagraphContent(withoutTheFieldsOwnMarks(node), undefined, undefined, textBoxAnchorMarkers, false, fieldFormattingContext).filter(isSimpleFieldReadContent);
  const displayText = attrs.displayText ?? "";
  const displayRun = {
    type: "run",
    content: [{ type: "text", text: displayText }],
    ...formatting && Object.keys(formatting).length > 0 ? { formatting } : {}
  };
  if (marks) {
    restoreRunRecord(displayRun, marks);
  }
  const fieldContent = extractedContent.length > 0 ? synchronizeFieldDisplayText(extractedContent, displayText, displayRun) : [];
  const fallbackFieldContent = displayText ? [displayRun] : reconcileEmptyFieldResultRuns(attrs._docxEmptyResultRuns, displayRun);
  if (attrs.fieldKind === "complex") {
    const complex = {
      type: "complexField",
      instruction: attrs.instruction,
      fieldType: attrs.fieldType,
      fieldCode: attrs._docxFieldCode?.instruction === attrs.instruction ? attrs._docxFieldCode.runs : [],
      fieldResult: fieldContent.length > 0 ? fieldContent.filter((content) => content.type === "run") : fallbackFieldContent
    };
    if (attrs.fldLock !== undefined) {
      complex.fldLock = attrs.fldLock;
    }
    if (attrs.dirty !== undefined) {
      complex.dirty = attrs.dirty;
    }
    if (attrs.fieldResultIsFallback !== undefined) {
      complex.fieldResultIsFallback = attrs.fieldResultIsFallback;
    }
    if (attrs.formFieldDataXml !== undefined) {
      complex.formFieldDataXml = attrs.formFieldDataXml;
    }
    return complex;
  }
  const simple = {
    type: "simpleField",
    instruction: attrs.instruction,
    fieldType: attrs.fieldType,
    content: fieldContent.length > 0 ? fieldContent : fallbackFieldContent
  };
  if (attrs.fldLock !== undefined) {
    simple.fldLock = attrs.fldLock;
  }
  if (attrs.dirty !== undefined) {
    simple.dirty = attrs.dirty;
  }
  return simple;
}
var reconcileEmptyFieldResultRuns = (runs, displayRun) => {
  if (!runs?.length)
    return [];
  const firstFormatting = runs.findIndex((run) => run.formatting !== undefined);
  const formattingOwner = firstFormatting < 0 ? 0 : firstFormatting;
  const projectedChanges = displayRun.propertyChanges ?? [];
  const projectedById = new Map;
  projectedChanges.forEach((change, index) => {
    const positions = projectedById.get(change.info.id) ?? [];
    positions.push(index);
    projectedById.set(change.info.id, positions);
  });
  const usedChanges = new Set;
  const reconciled = runs.map((run, index) => {
    const propertyChanges = run.propertyChanges?.flatMap((change) => {
      const projectedIndex = projectedById.get(change.info.id)?.shift();
      if (projectedIndex === undefined)
        return [];
      usedChanges.add(projectedIndex);
      const projected = projectedChanges[projectedIndex];
      return projected ? [projected] : [];
    });
    if (index !== formattingOwner && !run.propertyChanges && index !== 0)
      return run;
    let formatting = index === formattingOwner ? displayRun.formatting : run.formatting;
    if (index === formattingOwner && !formatting && run.formatting && Object.keys(run.formatting).length === 0) {
      formatting = run.formatting;
    }
    const preservedAttributes = index === 0 ? displayRun.preservedAttributes ?? run.preservedAttributes : run.preservedAttributes;
    const current = {
      type: "run",
      content: run.content,
      ...formatting ? { formatting } : {},
      ...propertyChanges?.length ? { propertyChanges } : {},
      ...preservedAttributes ? { preservedAttributes } : {}
    };
    return current;
  });
  const newChanges = projectedChanges.filter((_, index) => !usedChanges.has(index));
  if (newChanges.length > 0) {
    const first = reconciled[0];
    if (first) {
      reconciled[0] = {
        ...first,
        propertyChanges: [...first.propertyChanges ?? [], ...newChanges]
      };
    }
  }
  return reconciled;
};
var withoutHyphenElements = (items) => items.filter((item) => {
  switch (item.type) {
    case "run": {
      const kept = item.content.filter(({ type }) => type !== "softHyphen" && type !== "noBreakHyphen");
      if (kept.length === item.content.length) {
        return true;
      }
      item.content = kept;
      return kept.length > 0;
    }
    case "hyperlink":
      item.children = withoutHyphenElements(item.children);
      return true;
    case "inlineWrapper":
    case "insertion":
    case "deletion":
    case "moveFrom":
    case "moveTo":
      item.content = withoutHyphenElements(item.content);
      return true;
    default:
      return true;
  }
});
var synchronizeFieldDisplayText = (fieldContent, displayText, fallbackRun) => {
  const currentText = getFindParagraphText({
    type: "paragraph",
    content: fieldContent
  });
  if (currentText === displayText) {
    return fieldContent;
  }
  const content = withoutHyphenElements(fieldContent);
  const visitRunsIn = (items, visit) => {
    for (const child of items) {
      if (child.type === "run") {
        visit(child);
        continue;
      }
      if (child.type === "hyperlink" || child.type === "inlineWrapper" || child.type === "insertion" || child.type === "deletion" || child.type === "moveFrom" || child.type === "moveTo") {
        visitRunsIn(child.type === "hyperlink" ? child.children : child.content, visit);
      }
    }
  };
  const visitRuns = (visit) => {
    visitRunsIn(content, visit);
  };
  let replacedText = false;
  visitRuns((run) => {
    for (const runContent of run.content) {
      if (runContent.type !== "text") {
        continue;
      }
      runContent.text = replacedText ? "" : displayText;
      replacedText = true;
    }
  });
  if (replacedText) {
    return content;
  }
  const hyperlink = content.find((child) => child.type === "hyperlink");
  if (!hyperlink) {
    content.push(fallbackRun);
    return content;
  }
  const firstEnd = hyperlink.children.findIndex((child) => child.type === "bookmarkEnd");
  hyperlink.children.splice(firstEnd < 0 ? hyperlink.children.length : firstEnd, 0, fallbackRun);
  return content;
};
function createMathFromNode(node) {
  const attrs = expectMathAttrs(node);
  const math = {
    type: "mathEquation",
    display: attrs.display ?? "inline",
    ommlXml: attrs.ommlXml
  };
  if (attrs.plainText) {
    math.plainText = attrs.plainText;
  }
  return math;
}
var hoistUniformRevision = (sdt, enclosingIds) => {
  const only = sdt.content.length === 1 ? sdt.content.at(0) : undefined;
  if (only === undefined || !isRevisionWrapper(only) || !enclosingIds.includes(only.info.id)) {
    return sdt;
  }
  const admitted = only.content.filter(isInlineSdtContent);
  if (admitted.length !== only.content.length) {
    return sdt;
  }
  return { ...only, content: [{ ...sdt, content: admitted }] };
};
function createInlineSdtFromNode({
  node,
  paragraphOffsetBase,
  lastOffsetByCommentId,
  textBoxAnchorMarkers,
  formattingContext,
  openedBefore,
  openedAfter
}) {
  const attrs = expectSdtAttrs(node);
  const properties = sdtPropertiesFromAttrs(attrs);
  const content = extractParagraphContent(node, undefined, undefined, textBoxAnchorMarkers, false, formattingContext, node.childCount === 0 ? undefined : {
    openedBefore,
    openedAfter,
    paragraphOffsetBase,
    lastOffsetByCommentId
  }).filter(isInlineSdtContent);
  return hoistUniformRevision({
    type: "inlineSdt",
    properties,
    content
  }, enclosingRevisionIds(node));
}
var carriedRunFormatting = (formatting) => formatting && Object.keys(formatting).length > 0 ? { formatting } : {};
var restoredDrawingAnchor = (anchor) => anchor === undefined ? undefined : {
  ...anchor,
  ...anchor.simplePosition === undefined ? {} : { simplePosition: { ...anchor.simplePosition } }
};
function createImageRun(node) {
  const attrs = expectImageAttrs(node);
  const wrapType = attrs.wrapType || "inline";
  const wrap = { type: wrapType };
  assignWrapDistances(wrap, attrs);
  if (attrs.wrapText) {
    wrap.wrapText = attrs.wrapText;
  }
  const authoredEmu = attrs._docxAuthoredEmu;
  const rId = relationshipIdOf(attrs.rId);
  const image = {
    type: "image",
    ...rId === undefined ? {} : { rId },
    src: attrs.src,
    size: {
      width: emuFromPixels(attrs.width || 0, "width", authoredEmu, emuToPixels),
      height: emuFromPixels(attrs.height || 0, "height", authoredEmu, emuToPixels)
    },
    wrap
  };
  if (attrs.pictureNames != null) {
    image.pictureNames = { ...attrs.pictureNames };
  }
  if (attrs.docPrName != null) {
    image.docPrName = attrs.docPrName;
  }
  if (attrs.alt != null) {
    image.alt = attrs.alt;
  }
  if (attrs.title != null) {
    image.title = attrs.title;
  }
  const imageTransform = readAuthoredTransform(attrs);
  if (imageTransform) {
    image.transform = imageTransform;
  }
  if (attrs.opacity != null) {
    image.opacity = attrs.opacity;
  }
  if (attrs.brightness != null || attrs.contrast != null) {
    image.effects = {
      ...attrs.brightness == null ? {} : { brightness: attrs.brightness },
      ...attrs.contrast == null ? {} : { contrast: attrs.contrast }
    };
  }
  const imagePosition = imagePositionFromAttrs(attrs.position);
  if (imagePosition) {
    image.position = imagePosition;
  }
  const imageAnchor = restoredDrawingAnchor(attrs.anchor);
  if (imageAnchor) {
    image.anchor = imageAnchor;
  }
  if (attrs.decorative !== undefined) {
    image.decorative = attrs.decorative;
  }
  if (attrs.hidden !== undefined) {
    image.hidden = attrs.hidden;
  }
  if (attrs.docPrExtensions !== undefined) {
    image.docPrExtensions = [...attrs.docPrExtensions];
  }
  if (attrs.frameLocks !== undefined) {
    image.frameLocks = { ...attrs.frameLocks };
  }
  if (attrs.borderWidth && attrs.borderWidth > 0) {
    const outline = {
      width: emuFromPixels(attrs.borderWidth, "borderWidth", authoredEmu, emuToStrokePixels),
      dash: presetDashForCssBorderStyle(attrs.borderStyle)
    };
    if (attrs.borderColor) {
      outline.color = { rgb: attrs.borderColor.replace("#", "") };
    }
    image.outline = outline;
  }
  if (attrs.hlinkHref) {
    image.hlinkHref = attrs.hlinkHref;
  }
  if (attrs.docPrId !== undefined) {
    image.id = attrs.docPrId;
  }
  if (attrs.hlinkClickSource !== undefined) {
    image.hlinkClickSource = { ...attrs.hlinkClickSource };
  }
  if (attrs.hlinkHoverXml !== undefined) {
    image.hlinkHoverXml = attrs.hlinkHoverXml;
  }
  if (attrs.hlinkRId) {
    image.hlinkRId = attrs.hlinkRId;
  }
  const cropTop = attrs.cropTop != null && attrs.cropTop > 0 ? attrs.cropTop : undefined;
  const cropRight = attrs.cropRight != null && attrs.cropRight > 0 ? attrs.cropRight : undefined;
  const cropBottom = attrs.cropBottom != null && attrs.cropBottom > 0 ? attrs.cropBottom : undefined;
  const cropLeft = attrs.cropLeft != null && attrs.cropLeft > 0 ? attrs.cropLeft : undefined;
  if (cropTop !== undefined || cropRight !== undefined || cropBottom !== undefined || cropLeft !== undefined) {
    const crop = {};
    if (cropTop !== undefined) {
      crop.top = cropTop;
    }
    if (cropRight !== undefined) {
      crop.right = cropRight;
    }
    if (cropBottom !== undefined) {
      crop.bottom = cropBottom;
    }
    if (cropLeft !== undefined) {
      crop.left = cropLeft;
    }
    image.crop = crop;
  }
  const { paddingTop, paddingRight, paddingBottom, paddingLeft } = attrs;
  if (paddingTop !== undefined || paddingRight !== undefined || paddingBottom !== undefined || paddingLeft !== undefined) {
    const padding = {};
    if (paddingTop !== undefined) {
      padding.top = paddingTop;
    }
    if (paddingRight !== undefined) {
      padding.right = paddingRight;
    }
    if (paddingBottom !== undefined) {
      padding.bottom = paddingBottom;
    }
    if (paddingLeft !== undefined) {
      padding.left = paddingLeft;
    }
    image.padding = padding;
  }
  const run = {
    type: "run",
    ...carriedRunFormatting(attrs._docxRunFormatting),
    content: [drawingFromImageAttrs(image, attrs)]
  };
  restoreRunRecord(run, node.marks);
  return run;
}
var drawingFromImageAttrs = (image, attrs) => {
  const mode = attrs._docxRawXmlMode;
  switch (mode) {
    case undefined:
      return {
        type: "drawing",
        image,
        ...attrs._docxRawXml ? { rawXml: attrs._docxRawXml } : {},
        ...attrs._docxRawXml ? { rawImageFingerprint: imageRawXmlFingerprint(image) } : {}
      };
    case DRAWING_RAW_XML_MODES.PRESERVE_ONLY:
      return {
        type: "drawing",
        image,
        rawXml: attrs._docxRawXml ?? panic("Preservation-only ProseMirror image attrs must include raw XML."),
        rawXmlMode: DRAWING_RAW_XML_MODES.PRESERVE_ONLY
      };
    case DRAWING_RAW_XML_MODES.PREVIEW_ONLY:
      return {
        type: "drawing",
        image,
        rawXml: attrs._docxRawXml ?? panic("Preview-only ProseMirror image attrs must include raw XML."),
        rawImageFingerprint: attrs._docxRawImageFingerprint === undefined ? EDITED_PREVIEW_FINGERPRINT : imageRawXmlFingerprint(image),
        rawXmlMode: DRAWING_RAW_XML_MODES.PREVIEW_ONLY,
        ...attrs._docxLiftedTextBoxes === undefined ? {} : {
          liftedTextBoxes: copyLiftedTextBoxes(attrs._docxLiftedTextBoxes)
        }
      };
    default:
      return mode;
  }
};
var shapeContentFromNode = ({
  node,
  shape,
  captured
}) => {
  const xml = unchangedAlternateContentXml(node, captured);
  if (xml !== undefined) {
    return {
      type: "shape",
      shape,
      alternateContent: refingerprintShapeAlternateContent(shape, xml)
    };
  }
  const editedCapture = editedAlternateContent(node, captured);
  return editedCapture?.shapeFingerprint === undefined || editedCapture.structureFingerprint === undefined ? { type: "shape", shape } : {
    type: "shape",
    shape,
    alternateContent: {
      verbatimXml: editedCapture.xml,
      verbatimFingerprint: editedCapture.shapeFingerprint,
      verbatimStructureFingerprint: editedCapture.structureFingerprint
    }
  };
};
function createShapeRun(node) {
  const attrs = expectShapeAttrs(node);
  const authoredEmu = attrs._docxAuthoredEmu;
  const shape = {
    type: "shape",
    shapeType: attrs.shapeType || "rect",
    size: {
      width: attrs.width ? emuFromPixels(attrs.width, "width", authoredEmu, emuToPixels) : 0,
      height: attrs.height ? emuFromPixels(attrs.height, "height", authoredEmu, emuToPixels) : 0
    }
  };
  if (attrs.shapeId) {
    shape.id = attrs.shapeId;
  }
  if (attrs.shapeName !== undefined) {
    shape.name = attrs.shapeName;
  }
  if (attrs.alt !== undefined) {
    shape.alt = attrs.alt;
  }
  if (attrs.title !== undefined) {
    shape.title = attrs.title;
  }
  const geometryAdjustments = parseShapeGeometryAdjustments(attrs.geometryAdjustments);
  if (geometryAdjustments !== undefined) {
    shape.geometryAdjustments = geometryAdjustments;
  }
  const shapeTransform = readAuthoredTransform(attrs);
  if (shapeTransform) {
    shape.transform = shapeTransform;
  }
  const wrap = { type: attrs.wrapType || "inline" };
  assignWrapDistances(wrap, attrs);
  if (attrs.wrapText) {
    wrap.wrapText = attrs.wrapText;
  }
  shape.wrap = wrap;
  const shapePosition = imagePositionFromAttrs(attrs.position);
  if (shapePosition) {
    shape.position = shapePosition;
  }
  const shapeAnchor = restoredDrawingAnchor(attrs.anchor);
  if (shapeAnchor) {
    shape.anchor = shapeAnchor;
  }
  if (attrs.fillType === "gradient" && attrs.gradientStops) {
    try {
      const parsed = JSON.parse(attrs.gradientStops);
      const gradient = {
        type: attrs.gradientType || "linear",
        stops: parsed.map((s) => ({
          position: s.position,
          color: { rgb: s.color.replace("#", "") }
        }))
      };
      if (attrs.gradientAngle) {
        gradient.angle = attrs.gradientAngle;
      }
      shape.fill = { type: "gradient", gradient };
    } catch {
      shape.fill = {
        type: "solid",
        color: { rgb: (attrs.fillColor || "000000").replace("#", "") }
      };
    }
  } else if (attrs.fillColor) {
    shape.fill = {
      type: attrs.fillType ?? "solid",
      color: attrs.fillColorValue ?? { rgb: attrs.fillColor.replace("#", "") }
    };
  } else if (attrs.fillType === "none") {
    shape.fill = { type: "none" };
  }
  if (attrs.outlineStyle !== "none" && (attrs.outlineWidth !== undefined && attrs.outlineWidth > 0 || attrs.outlineColor || attrs.outlineStyle || attrs.outlineCap || attrs.outlineJoin || attrs.outlineHeadEnd || attrs.outlineTailEnd)) {
    const shapeOutline = {};
    if (attrs.outlineWidth !== undefined && attrs.outlineWidth > 0) {
      shapeOutline.width = emuFromPixels(attrs.outlineWidth, "outlineWidth", authoredEmu, emuToStrokePixels);
    }
    if (attrs.outlineStyle) {
      const dash = normalizeShapeOutlineDash(attrs.outlineStyle);
      if (dash !== undefined) {
        shapeOutline.dash = dash;
      }
    }
    if (attrs.outlineCap) {
      shapeOutline.cap = attrs.outlineCap;
    }
    if (attrs.outlineJoin) {
      shapeOutline.join = attrs.outlineJoin;
    }
    if (attrs.outlineHeadEnd) {
      shapeOutline.headEnd = attrs.outlineHeadEnd;
    }
    if (attrs.outlineTailEnd) {
      shapeOutline.tailEnd = attrs.outlineTailEnd;
    }
    if (attrs.outlineColor) {
      shapeOutline.color = attrs.outlineColorValue ?? {
        rgb: attrs.outlineColor.replace("#", "")
      };
    }
    shape.outline = shapeOutline;
  }
  const shapeContent = shapeContentFromNode({
    node,
    shape,
    captured: attrs._docxAlternateContent
  });
  const run = {
    type: "run",
    ...carriedRunFormatting(attrs._docxRunFormatting),
    content: [shapeContent]
  };
  restoreRunRecord(run, node.marks);
  return run;
}
function inferTableBorders(rows) {
  for (const row of rows) {
    for (const cell of row.cells) {
      const borders = cell.formatting?.borders;
      if (borders) {
        const base = borders.top || borders.left || borders.right || borders.bottom || borders.insideH || borders.insideV;
        if (!base) {
          return;
        }
        return {
          top: borders.top ?? base,
          bottom: borders.bottom ?? base,
          left: borders.left ?? base,
          right: borders.right ?? base,
          insideH: borders.insideH ?? borders.bottom ?? base,
          insideV: borders.insideV ?? borders.right ?? base
        };
      }
    }
  }
  return;
}
function convertPMTable(node, documentCounts, styleResolver = null) {
  const attrs = expectTableAttrs(node);
  const rows = convertPMTableRows(node, documentCounts, styleResolver);
  const formatting = tableAttrsToFormatting(attrs) || undefined;
  if (!formatting?.borders && !attrs._originalFormatting) {
    const inferredBorders = inferTableBorders(rows);
    if (inferredBorders) {
      if (formatting) {
        formatting.borders = inferredBorders;
      } else {
        const minTable = {
          type: "table",
          formatting: { borders: inferredBorders },
          rows
        };
        if (attrs.columnWidths) {
          minTable.columnWidths = attrs.columnWidths;
        }
        restoreCarriedTableAttrs(minTable, attrs);
        return minTable;
      }
    }
  }
  const table = { type: "table", rows };
  if (attrs.columnWidths) {
    table.columnWidths = attrs.columnWidths;
  }
  if (formatting && Object.keys(formatting).length > 0) {
    table.formatting = formatting;
  }
  restoreCarriedTableAttrs(table, attrs);
  return table;
}
function restoreCarriedTableAttrs(table, attrs) {
  const widths = table.columnWidths;
  const omitted = attrs._omittedColumnWidths;
  if (widths !== undefined && omitted?.columnCount === widths.length && Array.isArray(omitted.indices)) {
    const indices = [
      ...new Set(omitted.indices.filter((index) => typeof index === "number" && Number.isInteger(index) && widths[index] === 0))
    ].sort((left, right) => left - right);
    if (indices.length > 0)
      table.omittedColumnWidthIndices = indices;
  }
  if (Array.isArray(attrs.tblPrChange) && attrs.tblPrChange.length > 0) {
    table.propertyChanges = [...attrs.tblPrChange];
  }
  if (attrs._bookmarks && attrs._bookmarks.length > 0) {
    table.bookmarks = attrs._bookmarks;
  }
  if (hasSinkChildren(attrs._preserved)) {
    table.preserved = attrs._preserved;
  }
  if (attrs.carrierStack?.length)
    table.carrierStack = attrs.carrierStack;
}
function convertPMTableRows(node, documentCounts, styleResolver = null) {
  const rows = [];
  const activeVerticalMerges = new Map;
  node.forEach((rowNode) => {
    if (rowNode.type.name === "tableRow") {
      rows.push(convertPMTableRow(rowNode, documentCounts, activeVerticalMerges, styleResolver));
    }
  });
  return rows;
}
function buildCellMarginsFromAttrs(m) {
  const margins = {};
  if (m.top !== null && m.top !== undefined) {
    margins.top = { value: m.top, type: "dxa" };
  }
  if (m.bottom !== null && m.bottom !== undefined) {
    margins.bottom = { value: m.bottom, type: "dxa" };
  }
  if (m.left !== null && m.left !== undefined) {
    margins.left = { value: m.left, type: "dxa" };
  }
  if (m.right !== null && m.right !== undefined) {
    margins.right = { value: m.right, type: "dxa" };
  }
  return margins;
}
var sameResolvedValue = (live, resolved) => resolved !== undefined && resolved !== null && sameFormattingValue(live, resolved);
function tableAttrsToFormatting(attrs) {
  if (attrs._originalFormatting) {
    const orig = attrs._originalFormatting;
    const result = { ...orig };
    if (attrs.styleId !== (orig.styleId ?? undefined)) {
      if (attrs.styleId) {
        result.styleId = attrs.styleId;
      } else {
        delete result.styleId;
      }
    }
    if (attrs.justification !== (orig.justification ?? undefined)) {
      if (attrs.justification) {
        result.justification = attrs.justification;
      } else {
        delete result.justification;
      }
    }
    if (attrs.floating !== (orig.floating ?? undefined)) {
      if (attrs.floating) {
        result.floating = attrs.floating;
      } else {
        delete result.floating;
      }
    }
    if (attrs.look !== (orig.look ?? undefined)) {
      if (attrs.look) {
        result.look = attrs.look;
      } else {
        delete result.look;
      }
    }
    if (attrs.borders !== (orig.borders ?? undefined)) {
      if (attrs.borders) {
        result.borders = attrs.borders;
      } else {
        delete result.borders;
      }
    }
    const tableWidth = attrs.width;
    const tableWidthType = attrs.widthType;
    const origWidthVal = orig.width?.value;
    const origWidthType = orig.width?.type;
    if (tableWidth !== origWidthVal || tableWidthType !== origWidthType) {
      if (tableWidth !== undefined || tableWidthType !== undefined) {
        result.width = {
          value: tableWidth ?? 0,
          type: tableWidthType ?? "dxa"
        };
      } else {
        delete result.width;
      }
    }
    if (attrs.cellMargins && !sameResolvedValue(attrs.cellMargins, attrs._resolvedCellMargins)) {
      result.cellMargins = buildCellMarginsFromAttrs(attrs.cellMargins);
    }
    return result;
  }
  const tableWidth = attrs.width;
  const tableWidthType = attrs.widthType;
  const hasFormatting = attrs.styleId || tableWidth !== undefined || tableWidthType !== undefined || attrs.justification || attrs.floating || attrs.cellMargins || attrs.look || attrs.borders;
  if (!hasFormatting) {
    return;
  }
  const cellMargins = attrs.cellMargins ? buildCellMarginsFromAttrs(attrs.cellMargins) : undefined;
  let width;
  if (tableWidth !== undefined || tableWidthType !== undefined) {
    width = {
      value: tableWidth ?? 0,
      type: tableWidthType ?? "dxa"
    };
  }
  const f = {};
  if (attrs.styleId) {
    f.styleId = attrs.styleId;
  }
  if (width) {
    f.width = width;
  }
  if (attrs.justification) {
    f.justification = attrs.justification;
  }
  if (attrs.floating) {
    f.floating = attrs.floating;
  }
  if (cellMargins) {
    f.cellMargins = cellMargins;
  }
  if (attrs.look) {
    f.look = attrs.look;
  }
  if (attrs.borders) {
    f.borders = attrs.borders;
  }
  return f;
}
var withOmittedGridSlots = (formatting, row) => {
  const statedBefore = formatting?.gridBefore ?? 0;
  const statedAfter = formatting?.gridAfter ?? 0;
  const { gridBefore, gridAfter } = rowGridOmissions(row, statedAfter);
  if (gridBefore === statedBefore && gridAfter === statedAfter) {
    return formatting;
  }
  const next = { ...formatting };
  if (gridBefore > 0)
    next.gridBefore = gridBefore;
  else
    delete next.gridBefore;
  if (gridAfter > 0)
    next.gridAfter = gridAfter;
  else
    delete next.gridAfter;
  return next;
};
function convertPMTableRow(node, documentCounts, activeVerticalMerges, styleResolver = null) {
  const attrs = expectTableRowAttrs(node);
  const cells = [];
  let gridColumn = 0;
  const appendActiveVerticalMerges = () => {
    if (!activeVerticalMerges) {
      return;
    }
    let activeMerge = activeVerticalMerges.get(gridColumn);
    while (activeMerge) {
      const preservedCell = activeMerge.continuationCells?.shift();
      cells.push(preservedCell ? continuationCellSpanning(preservedCell, activeMerge.colspan) : createVerticalMergeContinuationCell(activeMerge.colspan));
      activeMerge.remainingRows -= 1;
      if (activeMerge.remainingRows <= 0) {
        activeVerticalMerges.delete(gridColumn);
      }
      gridColumn += activeMerge.colspan;
      activeMerge = activeVerticalMerges.get(gridColumn);
    }
  };
  node.forEach((cellNode) => {
    if (cellNode.type.name === "tableCell" || cellNode.type.name === "tableHeader") {
      const cellAttrs = expectTableCellAttrs(cellNode);
      const colspan = Math.max(cellAttrs.colspan, 1);
      if (cellAttrs._omittedGridSlot) {
        const placeholderIsEmpty = cellNode.childCount === 1 && cellNode.child(0).type.name === "paragraph" && cellNode.child(0).content.size === 0;
        if (!placeholderIsEmpty) {
          panic("An omitted table grid slot acquired authored content");
        }
        gridColumn += colspan;
        return;
      }
      appendActiveVerticalMerges();
      cells.push(convertPMTableCell(cellNode, documentCounts, styleResolver));
      if (cellAttrs.rowspan > 1) {
        const continuationCells = cellAttrs._docxVMergeContinuationCells !== undefined && cellAttrs._docxVMergeContinuationCells !== null ? restoreTableCellsWithParagraphPropertySources(decodeTableCellParagraphSourcePayload(cellAttrs._docxVMergeContinuationCells)) : undefined;
        activeVerticalMerges?.set(gridColumn, {
          remainingRows: cellAttrs.rowspan - 1,
          colspan,
          ...continuationCells ? { continuationCells: [...continuationCells] } : {}
        });
      }
      gridColumn += colspan;
    }
  });
  appendActiveVerticalMerges();
  const row = { type: "tableRow", cells };
  const rowFormatting = withOmittedGridSlots(tableRowAttrsToFormatting(attrs), node);
  if (rowFormatting) {
    row.formatting = rowFormatting;
  }
  if (attrs._tablePropertyExceptions) {
    row.tablePropertyExceptions = attrs._tablePropertyExceptions;
  }
  if (Array.isArray(attrs.tblPrExChange) && attrs.tblPrExChange.length > 0) {
    row.tablePropertyExceptionChanges = [...attrs.tblPrExChange];
  }
  if (Array.isArray(attrs.trPrChange) && attrs.trPrChange.length > 0) {
    row.propertyChanges = [...attrs.trPrChange];
  }
  if (attrs._preservedAttributes && attrs._preservedAttributes.length > 0) {
    row.preservedAttributes = attrs._preservedAttributes;
  }
  if (attrs._bookmarks && attrs._bookmarks.length > 0) {
    row.bookmarks = attrs._bookmarks;
  }
  if (attrs._moveRangeMarkers?.length)
    row.moveRangeMarkers = attrs._moveRangeMarkers;
  if (attrs.contentControls && attrs.contentControls.length > 0) {
    row.contentControls = attrs.contentControls;
  }
  if (attrs.carrierStack?.length)
    row.carrierStack = attrs.carrierStack;
  if (hasSinkChildren(attrs._preserved)) {
    row.preserved = attrs._preserved;
  }
  if (attrs.trIns) {
    row.structuralChange = {
      type: "tableRowInsertion",
      info: {
        id: attrs.trIns.revisionId,
        author: attrs.trIns.author,
        ...attrs.trIns.date != null && { date: attrs.trIns.date },
        ...attrs.trIns.utcDate != null && {
          utcDate: {
            attribute: DATE_UTC_ATTRIBUTE,
            value: attrs.trIns.utcDate
          }
        },
        ...attrs.trIns.initials != null && { initials: attrs.trIns.initials }
      }
    };
  } else if (attrs.trDel) {
    row.structuralChange = {
      type: "tableRowDeletion",
      info: {
        id: attrs.trDel.revisionId,
        author: attrs.trDel.author,
        ...attrs.trDel.date != null && { date: attrs.trDel.date },
        ...attrs.trDel.utcDate != null && {
          utcDate: {
            attribute: DATE_UTC_ATTRIBUTE,
            value: attrs.trDel.utcDate
          }
        },
        ...attrs.trDel.initials != null && { initials: attrs.trDel.initials }
      }
    };
  }
  return row;
}
function continuationCellSpanning(cell, colspan) {
  const gridSpan = cell.formatting?.gridSpan ?? 1;
  if (gridSpan === colspan) {
    return cell;
  }
  const { gridSpan: _staleSpan, ...formatting } = cell.formatting ?? {};
  return {
    ...cell,
    formatting: {
      ...formatting,
      vMerge: "continue",
      ...colspan > 1 && { gridSpan: colspan }
    }
  };
}
function createVerticalMergeContinuationCell(colspan) {
  const formatting = { vMerge: "continue" };
  if (colspan > 1) {
    formatting.gridSpan = colspan;
  }
  return {
    type: "tableCell",
    content: [{ type: "paragraph", content: [] }],
    formatting
  };
}
function tableRowAttrsToFormatting(attrs) {
  const liveHeader = attrs.isHeader === true;
  if (attrs._originalFormatting) {
    const orig = attrs._originalFormatting;
    const result = { ...orig };
    if (attrs.height !== (orig.height?.value ?? undefined)) {
      if (attrs.height) {
        result.height = { value: attrs.height, type: "dxa" };
      } else {
        delete result.height;
      }
    }
    if (attrs.heightRule !== (orig.heightRule ?? undefined)) {
      if (attrs.heightRule) {
        result.heightRule = attrs.heightRule;
      } else {
        delete result.heightRule;
      }
    }
    const importedHeader = orig.header ?? attrs._resolvedHeader ?? false;
    if (liveHeader !== importedHeader) {
      if (liveHeader) {
        result.header = true;
      } else if (attrs._resolvedHeader === true) {
        result.header = false;
      } else {
        delete result.header;
      }
    }
    if (attrs.hidden !== orig.hidden) {
      if (attrs.hidden === undefined) {
        delete result.hidden;
      } else {
        result.hidden = attrs.hidden;
      }
    }
    return result;
  }
  const authoredHeader = liveHeader === (attrs._resolvedHeader === true) ? undefined : liveHeader;
  const hasFormatting = attrs.height || authoredHeader !== undefined || attrs.hidden !== undefined;
  if (!hasFormatting) {
    return;
  }
  const f = {};
  if (attrs.height) {
    f.height = { value: attrs.height, type: "dxa" };
  }
  if (attrs.heightRule) {
    f.heightRule = attrs.heightRule;
  }
  if (authoredHeader !== undefined) {
    f.header = authoredHeader;
  }
  if (attrs.hidden !== undefined) {
    f.hidden = attrs.hidden;
  }
  return f;
}
function convertPMTableCell(node, documentCounts, styleResolver = null) {
  const attrs = expectTableCellAttrs(node);
  const content = [];
  const textBoxAnchorMarkers = new Map;
  let previousStandaloneTextBox = null;
  node.forEach((contentNode) => {
    if (contentNode.type.name === "paragraph") {
      content.push(convertPMParagraph(contentNode, documentCounts, textBoxAnchorMarkers, styleResolver));
      previousStandaloneTextBox = null;
    } else if (contentNode.type.name === "table") {
      content.push(convertPMTable(contentNode, documentCounts, styleResolver));
      previousStandaloneTextBox = null;
    } else if (contentNode.type.name === "blockSdt") {
      content.push(convertPMBlockSdt(contentNode, styleResolver));
      previousStandaloneTextBox = null;
    } else if (contentNode.type.name === "blockCustomXml") {
      content.push(convertPMBlockCustomXml(contentNode, styleResolver));
      previousStandaloneTextBox = null;
    } else if (contentNode.type.name === "textBox") {
      previousStandaloneTextBox = appendTextBoxBlock(content, contentNode, {
        pendingPageBreaks: 0,
        previousStandaloneTextBox,
        textBoxAnchorMarkers,
        styleResolver
      });
    } else if (contentNode.type.name === "preservedBlock") {
      content.push({
        type: "preservedBlock",
        xml: expectPreservedBlockAttrs(contentNode).xml
      });
      previousStandaloneTextBox = null;
    } else if (contentNode.type.name === "blockBookmarkBoundary") {
      content.push(blockBookmarkMarker(contentNode));
      previousStandaloneTextBox = null;
    } else if (contentNode.type.name === "blockMoveRangeBoundary") {
      content.push({ ...expectMoveRangeBoundaryAttrs(contentNode) });
      previousStandaloneTextBox = null;
    } else if (contentNode.type.name === "blockCommentRangeBoundary") {
      content.push({ ...expectCommentRangeBoundaryAttrs(contentNode).marker });
      previousStandaloneTextBox = null;
    }
  });
  removeUnresolvedTextBoxAnchors(content, textBoxAnchorMarkers);
  const cell = { type: "tableCell", content };
  if (attrs._docxCellId !== undefined) {
    cell.id = attrs._docxCellId;
  }
  const cellFormatting = tableCellAttrsToFormatting(attrs);
  if (cellFormatting) {
    cell.formatting = cellFormatting;
  }
  if (Array.isArray(attrs.tcPrChange) && attrs.tcPrChange.length > 0) {
    cell.propertyChanges = [...attrs.tcPrChange];
  }
  if (attrs.contentControls && attrs.contentControls.length > 0) {
    cell.contentControls = attrs.contentControls;
  }
  if (attrs.carrierStack?.length)
    cell.carrierStack = attrs.carrierStack;
  if (attrs.cellMarker) {
    const info = {
      id: attrs.cellMarker.info.revisionId,
      author: attrs.cellMarker.info.author,
      ...attrs.cellMarker.info.date != null && {
        date: attrs.cellMarker.info.date
      },
      ...attrs.cellMarker.info.utcDate != null && {
        utcDate: {
          attribute: DATE_UTC_ATTRIBUTE,
          value: attrs.cellMarker.info.utcDate
        }
      },
      ...attrs.cellMarker.info.initials != null && {
        initials: attrs.cellMarker.info.initials
      }
    };
    if (attrs.cellMarker.kind === "merge") {
      cell.structuralChange = {
        type: "tableCellMerge",
        info,
        ...attrs.cellMarker.verticalMerge !== undefined ? { verticalMerge: attrs.cellMarker.verticalMerge } : {},
        ...attrs.cellMarker.verticalMergeOriginal !== undefined ? { verticalMergeOriginal: attrs.cellMarker.verticalMergeOriginal } : {}
      };
    } else {
      cell.structuralChange = {
        type: attrs.cellMarker.kind === "ins" ? "tableCellInsertion" : "tableCellDeletion",
        info
      };
    }
  }
  return cell;
}
var standaloneTableCellFromProseMirror = (node) => convertPMTableCell(node);
var standaloneTableRowsFromProseMirror = (node, styleResolver = null) => convertPMTableRows(node, undefined, styleResolver);
var cellShadingFromAttrs = (attrs) => attrs.backgroundColor ? { fill: { rgb: attrs.backgroundColor } } : { pattern: "nil" };
function tableCellAttrsToFormatting(attrs) {
  const backgroundChanged = attrs.backgroundColor !== attrs._resolvedBackgroundColor;
  if (attrs._originalFormatting) {
    const orig = attrs._originalFormatting;
    const result = { ...orig };
    if (attrs.colspan > 1) {
      result.gridSpan = attrs.colspan;
    } else {
      delete result.gridSpan;
    }
    if (attrs.rowspan > 1) {
      result.vMerge = "restart";
    } else if (result.vMerge === "restart" && !attrs._preserveVMergeRestart) {
      delete result.vMerge;
    }
    const authoredWidth = attrs._authoredWidth;
    if (authoredWidth) {
      result.width = authoredWidth;
    } else {
      delete result.width;
    }
    const verticalAlignBaseline = attrs._resolvedVerticalAlign ?? orig.verticalAlign ?? undefined;
    if ((attrs.verticalAlign ?? undefined) !== verticalAlignBaseline) {
      if (attrs.verticalAlign) {
        result.verticalAlign = attrs.verticalAlign;
      } else {
        delete result.verticalAlign;
      }
    }
    if (backgroundChanged) {
      result.shading = cellShadingFromAttrs(attrs);
    }
    if (attrs.borders && !sameResolvedValue(attrs.borders, attrs._resolvedBorders)) {
      result.borders = writableCopy(attrs.borders);
    }
    if (attrs.margins && !sameResolvedValue(attrs.margins, attrs._resolvedMargins)) {
      result.margins = buildCellMarginsFromAttrs(attrs.margins);
    }
    if (attrs.textDirection !== (orig.textDirection ?? undefined)) {
      if (attrs.textDirection) {
        result.textDirection = attrs.textDirection;
      } else {
        delete result.textDirection;
      }
    }
    if (attrs.noWrap !== (orig.noWrap ?? undefined)) {
      if (attrs.noWrap === true) {
        result.noWrap = true;
      } else {
        delete result.noWrap;
      }
    }
    return Object.keys(result).length > 0 ? result : undefined;
  }
  const authoredWidth = attrs._authoredWidth;
  const hasFormatting = attrs.colspan > 1 || attrs.rowspan > 1 || authoredWidth !== undefined || attrs.verticalAlign || backgroundChanged || attrs.borders || attrs.margins || attrs.textDirection || attrs.noWrap === true;
  if (!hasFormatting) {
    return;
  }
  const f = {};
  if (attrs.colspan > 1) {
    f.gridSpan = attrs.colspan;
  }
  if (attrs.rowspan > 1) {
    f.vMerge = "restart";
  }
  if (authoredWidth) {
    f.width = authoredWidth;
  }
  if (attrs.verticalAlign) {
    f.verticalAlign = attrs.verticalAlign;
  }
  if (attrs.textDirection) {
    f.textDirection = attrs.textDirection;
  }
  if (attrs.noWrap === true) {
    f.noWrap = true;
  }
  if (backgroundChanged) {
    f.shading = cellShadingFromAttrs(attrs);
  }
  if (attrs.borders) {
    f.borders = writableCopy(attrs.borders);
  }
  if (attrs.margins) {
    f.margins = buildCellMarginsFromAttrs(attrs.margins);
  }
  return f;
}
var isUnchangedSourceEmptyPlaceholder = (blocks) => {
  const paragraph = blocks.at(0);
  if (blocks.length !== 1 || paragraph?.type !== "paragraph" || paragraph.content.length !== 0) {
    return false;
  }
  return Object.keys(paragraph).every((key) => key === "type" || key === "content" || key === "paraId" || key === "textId");
};
var projectTextBoxBodyContent = (state, blocks) => {
  switch (state.type) {
    case "source-empty":
      return isUnchangedSourceEmptyPlaceholder(blocks) ? { type: "source-empty" } : { type: "authored", content: blocks };
    case "authored":
      return { type: "authored", content: blocks };
    default: {
      const exhaustive = state;
      return exhaustive;
    }
  }
};
function convertPMTextBox(node, styleResolver = null) {
  const attrs = expectTextBoxAttrs(node);
  const authoredEmu = attrs._docxAuthoredEmu;
  const verticalAlign = normalizeShapeTextAnchor(attrs.verticalAlign);
  const childBlocks = [];
  node.forEach((child) => {
    switch (child.type.name) {
      case "paragraph":
        childBlocks.push(convertPMParagraph(child, undefined, undefined, styleResolver));
        break;
      case "table":
        childBlocks.push(convertPMTable(child, undefined, styleResolver));
        break;
      case "blockSdt":
        childBlocks.push(convertPMBlockSdt(child, styleResolver));
        break;
      case "blockCustomXml":
        childBlocks.push(convertPMBlockCustomXml(child, styleResolver));
        break;
      case "preservedBlock":
        childBlocks.push({
          type: "preservedBlock",
          xml: expectPreservedBlockAttrs(child).xml
        });
        break;
      case "blockBookmarkBoundary":
        childBlocks.push(blockBookmarkMarker(child));
        break;
      case "blockMoveRangeBoundary":
        childBlocks.push({ ...expectMoveRangeBoundaryAttrs(child) });
        break;
      case "blockCommentRangeBoundary":
        childBlocks.push({ ...expectCommentRangeBoundaryAttrs(child).marker });
        break;
      default:
        break;
    }
  });
  const textBodyContent = projectTextBoxBodyContent(attrs._docxTextBodyContentState, childBlocks);
  const margins = {};
  if (typeof attrs.marginTop === "number") {
    margins.top = emuFromPixels(attrs.marginTop, "marginTop", authoredEmu, emuToPixels);
  }
  if (typeof attrs.marginBottom === "number") {
    margins.bottom = emuFromPixels(attrs.marginBottom, "marginBottom", authoredEmu, emuToPixels);
  }
  if (typeof attrs.marginLeft === "number") {
    margins.left = emuFromPixels(attrs.marginLeft, "marginLeft", authoredEmu, emuToPixels);
  }
  if (typeof attrs.marginRight === "number") {
    margins.right = emuFromPixels(attrs.marginRight, "marginRight", authoredEmu, emuToPixels);
  }
  const shape = {
    type: "shape",
    shapeType: "textBox",
    size: {
      width: attrs.width ? emuFromPixels(attrs.width, "width", authoredEmu, emuToPixels) : 0,
      height: attrs.height ? emuFromPixels(attrs.height, "height", authoredEmu, emuToPixels) : 0
    },
    textBody: {
      content: textBodyContent.type === "source-empty" ? [] : textBodyContent.content,
      ...attrs.wordArt !== undefined ? { wordArt: attrs.wordArt } : {},
      ...attrs.autoFit !== undefined ? { autoFit: attrs.autoFit } : {},
      ...attrs.textWrap !== undefined ? { textWrap: attrs.textWrap } : {},
      ...verticalAlign !== undefined ? { anchor: verticalAlign } : {},
      ...Object.keys(margins).length > 0 ? { margins } : {}
    }
  };
  if (attrs.textBoxId) {
    shape.id = attrs.textBoxId;
  }
  if (attrs.textBoxName !== undefined) {
    shape.name = attrs.textBoxName;
  }
  if (attrs.alt !== undefined) {
    shape.alt = attrs.alt;
  }
  if (attrs.title !== undefined) {
    shape.title = attrs.title;
  }
  const transform = readAuthoredTransform(attrs);
  if (transform) {
    shape.transform = transform;
  }
  if (attrs.fillColor) {
    shape.fill = {
      type: "solid",
      color: { rgb: attrs.fillColor.replace("#", "") }
    };
  } else if (attrs.gradientFill?.gradient) {
    shape.fill = structuredClone(attrs.gradientFill);
  }
  if (attrs.outlineStyle !== "none" && attrs.outlineWidth && attrs.outlineWidth > 0) {
    const tbOutline = {
      width: emuFromPixels(attrs.outlineWidth, "outlineWidth", authoredEmu, emuToStrokePixels),
      dash: normalizeShapeOutlineDash(attrs.outlineStyle) ?? "solid"
    };
    if (attrs.outlineColor) {
      tbOutline.color = { rgb: attrs.outlineColor.replace("#", "") };
    }
    shape.outline = tbOutline;
  }
  const wrap = textBoxWrapFromAttrs(attrs);
  if (wrap) {
    shape.wrap = wrap;
  }
  const position = imagePositionFromAttrs(attrs.position);
  if (position) {
    shape.position = position;
  }
  const anchor = restoredDrawingAnchor(attrs.anchor);
  if (anchor) {
    shape.anchor = anchor;
  }
  if (attrs._docxGroupChild) {
    shape.groupChild = {
      path: [...attrs._docxGroupChild.path],
      text: attrs._docxGroupChild.text,
      content: attrs._docxGroupChild.content
    };
  }
  const shapeContent = shapeContentFromNode({
    node,
    shape,
    captured: attrs._docxAlternateContent
  });
  const run = { type: "run", content: [shapeContent] };
  const trackedChange = attrs._docxTrackedChange;
  const inlineSdts = attrs._docxInlineSdts ?? [];
  if (inlineSdts.length > 0) {
    let wrapped = trackedChange ? { type: trackedChange.type, info: trackedChange.info, content: [run] } : run;
    for (let index = inlineSdts.length - 1;index >= 0; index -= 1) {
      const sdtAttrs = inlineSdts[index];
      if (!sdtAttrs) {
        continue;
      }
      wrapped = {
        type: "inlineSdt",
        properties: sdtPropertiesFromAttrs(sdtAttrs),
        content: [wrapped]
      };
    }
    return {
      type: "paragraph",
      content: [wrapped]
    };
  }
  return {
    type: "paragraph",
    content: trackedChange ? [{ type: trackedChange.type, info: trackedChange.info, content: [run] }] : [run]
  };
}
function proseDocToBlocks(pmDoc, baseContent, styles) {
  const blocks = extractBlocks(pmDoc, "resolve", styles ? createStyleEngine(styles) : null);
  joinCommentRangesAcrossParagraphs(blocks);
  joinBookmarkRangesAcrossParagraphs(blocks);
  linkMergePropertyChanges(blocks);
  completeCommentReferences(blocks);
  const linkedSources = restoreLinkedParagraphPropertySources(blocks);
  if (baseContent) {
    restoreParagraphPropertySources(blocks, baseContent, linkedSources.targets, linkedSources.sources);
  }
  return blocks;
}
export {
  fromProseDoc,
  marksToTextFormatting2 as marksToTextFormatting,
  proseDocToBlocks,
  standaloneTableCellFromProseMirror,
  standaloneTableRowsFromProseMirror,
  tableAttrsToFormatting,
  tableCellAttrsToFormatting,
  tableRowAttrsToFormatting
};
