// src/layout-bridge/convert/paragraphBlockCache.ts
import { documentFontFactsCacheIdentity } from "../../fonts/documentFontFacts.js";
import { noteParagraphOrigin } from "../../layout-engine/measure/paragraphKeyMemo.js";
import { shiftParagraphPmAnchors } from "../../layout-engine/types.js";
import {
  getParagraphFrame,
  setParagraphFrame
} from "../../utils/paragraphFrame.js";
var sameEntries = (left, right) => left === right || left !== undefined && right !== undefined && left.size === right.size && [...left].every(([key, value]) => right.has(key) && right.get(key) === value);
var sameMembers = (left, right) => left === right || left !== undefined && right !== undefined && left.size === right.size && [...left].every((member) => right.has(member));
var sameFields = (left, right) => {
  if (left === right)
    return true;
  if (left === undefined || right === undefined)
    return false;
  const keys = Object.keys(left);
  return keys.length === Object.keys(right).length && keys.every((key) => Object.hasOwn(right, key) && Reflect.get(left, key) === Reflect.get(right, key));
};
var CONVERSION_CONSTANTS = {
  altChunkMarkerText: (left, right) => left.altChunkMarkerText === right.altChunkMarkerText,
  altChunkContent: (left, right) => left.altChunkContent === right.altChunkContent,
  mathPresentation: (left, right) => left.mathPresentation === right.mathPresentation,
  showCommentHighlights: (left, right) => left.showCommentHighlights === right.showCommentHighlights,
  embeddedFontFamilyMap: (left, right) => left.embeddedFontFamilyMap === right.embeddedFontFamilyMap,
  documentFontFacts: (left, right) => documentFontFactsCacheIdentity(left.documentFontFacts) === documentFontFactsCacheIdentity(right.documentFontFacts),
  defaultFont: (left, right) => left.defaultFont === right.defaultFont,
  defaultSize: (left, right) => left.defaultSize === right.defaultSize,
  theme: (left, right) => left.theme === right.theme,
  styles: (left, right) => left.styles === right.styles,
  fontAlternates: (left, right) => sameEntries(left.fontAlternates, right.fontAlternates),
  pageContentHeight: (left, right) => left.pageContentHeight === right.pageContentHeight,
  splitPageBreakAndParagraphMark: (left, right) => left.splitPageBreakAndParagraphMark === right.splitPageBreakAndParagraphMark,
  defaultTabStopTwips: (left, right) => left.defaultTabStopTwips === right.defaultTabStopTwips,
  lineBreakRules: (left, right) => sameFields(left.lineBreakRules, right.lineBreakRules),
  doNotUseHTMLParagraphAutoSpacing: (left, right) => left.doNotUseHTMLParagraphAutoSpacing === right.doNotUseHTMLParagraphAutoSpacing,
  justificationCompatibility: (left, right) => sameFields(left.justificationCompatibility, right.justificationCompatibility),
  tableIndentCompatibility: (left, right) => sameFields(left.tableIndentCompatibility, right.tableIndentCompatibility),
  tableSideBorderAlignment: (left, right) => left.tableSideBorderAlignment === right.tableSideBorderAlignment,
  forceAnchorLayoutInCell: (left, right) => left.forceAnchorLayoutInCell === right.forceAnchorLayoutInCell,
  gutterAtTop: (left, right) => left.gutterAtTop === right.gutterAtTop,
  automaticHyphenation: (left, right) => sameFields(left.automaticHyphenation, right.automaticHyphenation),
  finalSectionDocumentGridLinePitchTwips: (left, right) => left.finalSectionDocumentGridLinePitchTwips === right.finalSectionDocumentGridLinePitchTwips,
  noteReferenceMarkText: (left, right) => left.noteReferenceMarkText === right.noteReferenceMarkText,
  storyKind: (left, right) => (left.storyKind ?? "body") === (right.storyKind ?? "body"),
  trailingEndnoteIds: (left, right) => sameMembers(left.trailingEndnoteIds, right.trailingEndnoteIds)
};
var CONSTANT_KEYS = Object.keys(CONVERSION_CONSTANTS);
var movedBlock = (block, delta, id) => {
  const moved = {
    ...shiftParagraphPmAnchors(block, delta),
    id,
    attrs: { ...block.attrs }
  };
  const frame = getParagraphFrame(block);
  if (frame !== undefined)
    setParagraphFrame(moved, frame);
  return moved;
};
var readsOtherBlocks = (node) => {
  let reads = false;
  node.descendants((child) => {
    if (reads)
      return false;
    if (child.type.name === "field" || child.type.name === "structuredField" || child.type.name === "textBoxAnchor") {
      reads = true;
      return false;
    }
    return true;
  });
  return reads;
};

class ParagraphBlockCache {
  constants;
  paragraphs = new WeakMap;
  conversion;
  use(options) {
    const kept = this.constants;
    this.constants = options;
    if (kept !== undefined && kept.numberingTabIgnoresIndent === options.numberingTabIgnoresIndent && CONSTANT_KEYS.every((key) => CONVERSION_CONSTANTS[key](kept, options)))
      return;
    this.paragraphs = new WeakMap;
    this.conversion = undefined;
  }
  lastConversion(doc) {
    const conversion = this.conversion;
    return conversion !== undefined && conversion.doc.sameMarkup(doc) ? conversion : undefined;
  }
  recordConversion(conversion) {
    this.conversion = conversion;
  }
  take(node, pmStart, listMarker, id) {
    const kept = this.paragraphs.get(node);
    if (!kept || kept.listMarker !== listMarker)
      return;
    const moved = movedBlock(kept.block, pmStart - kept.pmStart, id());
    noteParagraphOrigin(moved, kept.block);
    return moved;
  }
  keep(node, pmStart, listMarker, block) {
    if (this.paragraphs.get(node) === null)
      return;
    if (readsOtherBlocks(node)) {
      this.paragraphs.set(node, null);
      return;
    }
    const kept = movedBlock(block, 0, block.id);
    noteParagraphOrigin(block, kept);
    this.paragraphs.set(node, { listMarker, pmStart, block: kept });
  }
}
export {
  ParagraphBlockCache
};
