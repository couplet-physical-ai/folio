// src/docx/paragraphParser.ts
import { panic } from "better-result";
import {
  PARAGRAPH_MARK_CHANGE_KINDS,
  REVIEW_CARRIERS
} from "@stll/docx-core/model";
import { paragraphKeptCutsFromChanges } from "@stll/docx-core/ops";
import { isValidHexId } from "../utils/hexId.js";
import { attributeRemainder } from "./attributeRemainder.js";
import {
  parseBookmarkEnd as parseBookmarkEndFromModule,
  parseBookmarkStart as parseBookmarkStartFromModule
} from "./bookmarkParser.js";
import {
  CAPTURE,
  dispatchChildrenWithContext,
  ownedElsewhere,
  transitionalNamespaceOf,
  withPreservedChildren
} from "./containerChildren.js";
import { resolveDefaultParagraphStyle } from "./defaultParagraphStyle.js";
import { parseFieldType } from "./fieldParser.js";
import { fieldStateOf, parseFieldState } from "./fieldState.js";
import {
  foldListNumberFields,
  isListNumberField,
  isListNumberGapMarker,
  isTabOnlyRun
} from "./foldedListNumberFields.js";
import {
  HYPERLINK_CHILD_HANDLERS,
  parseHyperlink as parseHyperlinkFromModule,
  parseHyperlinkShell
} from "./hyperlinkParser.js";
import {
  EVERY_PARAGRAPH_CONTENT_IS_TRACKED_CHILD,
  holdsUnlinkableContent,
  isHyperlinkContent,
  isInlineSdtContent,
  isSimpleFieldContent,
  isTrackedChangeWrapperChild
} from "./inlineWrapperContent.js";
import {
  INLINE_WRAPPER_ELEMENTS,
  inlineWrapperOf
} from "./inlineWrapperParser.js";
import { preserveLinkedSdt } from "./linkedSdtPreservation.js";
import {
  parseCopyOriginMarker,
  parseKeptCutMarker,
  parseMarkupRangeMarker,
  parseMoveBookmarkMarker
} from "./markupRangeMarker.js";
import {
  computeListRendering,
  numberingLevelHasMarkerSlot
} from "./numberingParser.js";
import {
  mergeParagraphNumbering,
  paragraphNumberingReferenceId,
  resolveParagraphNumbering
} from "./numberingReference.js";
import { paraIdAttribute, textIdAttribute } from "./paraIdAttribute.js";
import { paraIdInRange } from "./paraIdRangeNormalization.js";
import {
  EMPTY_MARK_PROPERTIES_ATTRIBUTE,
  restoreEmptyMarkProperties
} from "./paragraphMarkPropertyPresence.js";
import { parseParagraphProperties } from "./paragraphProperties.js";
import { assignParagraphPropertySource } from "./paragraphPropertySource.js";
import {
  preservedInlineCapture,
  preserveInlineChild,
  preserveRunChild,
  withLooseFieldMarkupPreserved
} from "./preservedRunContent.js";
import { standalonePreviewLedger } from "./previewBudget.js";
import { FOLIO_REVIEW_HISTORY_NAMESPACE } from "./reviewHistoryNamespace.js";
import {
  legacyKeptCutPiece,
  parseParagraphMarkResolutionJoin,
  parseParagraphPropertyChangeOwner,
  parseResolutionJoins,
  parseSplitResolutionPiece,
  versionOneKeptMarkers
} from "./reviewResolutionProvenance.js";
import { consolidateParagraphContent } from "./runConsolidator.js";
import { parseRun, parseRunProperties, RUN_PROPERTY_OWNERS } from "./runParser.js";
import { runHoldsPayload } from "./runPayload.js";
import { omitsPreviousRunProperties } from "./runPropertyPresence.js";
import { captureSdtSiblingMarkers, parseSdtProperties } from "./sdtProperties.js";
import { parseSectionProperties } from "./sectionParser.js";
import { splitPieces, tagSplitPiece } from "./splitRevisionPieces.js";
import { hasAttributeAnySpelling } from "./strictNames.js";
import { scanRunForTextBoxDrawings } from "./textBoxParser.js";
import {
  parsePropertyChangeInfo,
  parseTrackedChangeInfo
} from "./trackedChangeInfo.js";
import { readUnnamedParagraphId } from "./unnamedParagraphIds.js";
import { captureVerbatimXml } from "./verbatimCapture.js";
import { isVmlPictParsedByRunParser } from "./vmlImageParser.js";
import {
  cloneElement,
  findChild,
  findChildByNamespaceUri,
  findChildrenByNamespaceUri,
  findWordprocessingChild,
  getAttribute,
  getAttributeByNamespaceUri,
  getChildElements,
  getLocalName,
  getNamespaceUri,
  mergeXmlnsDeclarations,
  parseBooleanElement,
  parseNumericAttribute,
  parseOnOffChild,
  selectAlternateContentBranch,
  WORDPROCESSINGML_NAMESPACE_URIS
} from "./xmlParser.js";
var FOLIO_REVIEW_HISTORY_NAMESPACES = new Set([
  FOLIO_REVIEW_HISTORY_NAMESPACE
]);
function extractMathText(el) {
  let text = "";
  if (el.type === "text" && typeof el.text === "string") {
    return el.text;
  }
  if (el.elements) {
    for (const child of el.elements) {
      const childName = child.name?.replace(/^.*:/u, "") ?? "";
      if (childName === "t" && child.elements) {
        for (const t of child.elements) {
          if (t.type === "text" && typeof t.text === "string") {
            text += t.text;
          }
        }
      } else {
        text += extractMathText(child);
      }
    }
  }
  return text;
}
var captureParagraphPropertySource = (pPr, paragraph) => captureVerbatimXml(cloneElement(pPr, {
  elements: (pPr.elements ?? []).flatMap((child) => {
    if (child.type !== "element") {
      return [child];
    }
    const localName = getLocalName(child.name);
    if (WORDPROCESSINGML_NAMESPACE_URIS.has(child.namespaceUri ?? "") && (localName === "sectPr" || localName === "pPrChange")) {
      return [];
    }
    if (localName !== "rPr" || !WORDPROCESSINGML_NAMESPACE_URIS.has(child.namespaceUri ?? "")) {
      return [child];
    }
    const elements = (child.elements ?? []).filter((runProperty) => {
      if (runProperty.type !== "element")
        return true;
      const runPropertyName = getLocalName(runProperty.name);
      return !WORDPROCESSINGML_NAMESPACE_URIS.has(runProperty.namespaceUri ?? "") || runPropertyName !== "rPrChange" && !PARAGRAPH_MARK_CHANGE_KINDS.some((kind) => kind === runPropertyName);
    });
    if (paragraph.formatting?.runProperties === undefined && elements.every((element) => element.type === "text" && (element.text === undefined || typeof element.text === "string" && element.text.trim() === "")))
      return [];
    return [cloneElement(child, { elements })];
  })
}));
var RENDERED_BREAK_INLINE_WRAPPERS = new Set([
  "hyperlink",
  "smartTag",
  "sdt",
  "sdtContent",
  "fldSimple",
  "customXml",
  "ins",
  "del",
  "moveFrom",
  "moveTo"
]);
var RENDERED_BREAK_NON_CONTENT_MARKERS = new Set([
  "pPr",
  "proofErr",
  "bookmarkStart",
  "bookmarkEnd",
  "commentRangeStart",
  "commentRangeEnd",
  "commentReference",
  "permStart",
  "permEnd",
  "rsidR",
  "sdtPr",
  "sdtEndPr",
  "smartTagPr"
]);
var RENDERED_BREAK_VISIBLE_RUN_CONTENT = new Set([
  "AlternateContent",
  "t",
  "tab",
  "br",
  "cr",
  "sym",
  "drawing",
  "pict",
  "object",
  "softHyphen",
  "noBreakHyphen",
  "fldChar",
  "instrText",
  "pgNum",
  "separator",
  "continuationSeparator",
  "footnoteRef",
  "endnoteRef",
  "footnoteReference",
  "endnoteReference",
  "ptab",
  "monthShort",
  "monthLong",
  "yearShort",
  "yearLong",
  "dayShort",
  "dayLong"
]);
function paragraphStartsWithRenderedPageBreak(node) {
  let sawRenderedPageBreak = false;
  const visit = (element) => {
    for (const child of getChildElements(element)) {
      const childName = getLocalName(child.name);
      if (RENDERED_BREAK_NON_CONTENT_MARKERS.has(childName)) {
        continue;
      }
      if (childName === "lastRenderedPageBreak") {
        sawRenderedPageBreak = true;
        continue;
      }
      if (childName === "r") {
        for (const runChild of getChildElements(child)) {
          const runChildName = getLocalName(runChild.name);
          if (runChildName === "rPr") {
            continue;
          }
          if (runChildName === "lastRenderedPageBreak") {
            sawRenderedPageBreak = true;
            continue;
          }
          if (runChildName === "br" && getAttribute(runChild, "w", "type") === "page") {
            return "forced";
          }
          if (RENDERED_BREAK_VISIBLE_RUN_CONTENT.has(runChildName)) {
            return "visible";
          }
        }
        continue;
      }
      if (RENDERED_BREAK_INLINE_WRAPPERS.has(childName)) {
        const result = visit(child);
        if (result !== "continue") {
          return result;
        }
        continue;
      }
      return "continue";
    }
    return "continue";
  };
  const outcome = visit(node);
  if (outcome === "forced") {
    return sawRenderedPageBreak;
  }
  return outcome === "visible" && sawRenderedPageBreak;
}
var TRACKED_CHANGE_PARSE_CONTEXT = {
  insertion: "default",
  deletion: "deletion",
  moveFrom: "deletion",
  moveTo: "default"
};
function replaceLocalName(name, localName) {
  if (!name) {
    return `w:${localName}`;
  }
  const colonIndex = name.indexOf(":");
  if (colonIndex === -1) {
    return localName;
  }
  return `${name.slice(0, colonIndex + 1)}${localName}`;
}
function normalizeDeletionContentElement(node) {
  if (node.type !== "element") {
    return node;
  }
  const localName = getLocalName(node.name);
  let mappedName = node.name;
  if (localName === "delText") {
    mappedName = replaceLocalName(node.name, "t");
  } else if (localName === "delInstrText") {
    mappedName = replaceLocalName(node.name, "instrText");
  }
  return cloneElement(node, {
    ...mappedName !== undefined ? { name: mappedName } : {},
    ...node.elements ? { elements: node.elements.map(normalizeDeletionContentElement) } : {}
  });
}
function parseParagraphPropertyChanges(pPr, theme, currentFormatting) {
  if (!pPr) {
    return;
  }
  const changes = findChildrenByNamespaceUri(pPr, WORDPROCESSINGML_NAMESPACE_URIS, "pPrChange").map((changeElement) => {
    const previousPPr = findChildByNamespaceUri(changeElement, WORDPROCESSINGML_NAMESPACE_URIS, "pPr");
    const previousFormatting = parseParagraphProperties(previousPPr, theme);
    const change = {
      type: "paragraphPropertyChange",
      info: parsePropertyChangeInfo(changeElement)
    };
    const { resolvesWith } = parseParagraphPropertyChangeOwner(changeElement);
    if (resolvesWith !== undefined)
      change.resolvesWith = resolvesWith;
    if (previousFormatting !== undefined) {
      change.previousFormatting = previousFormatting;
    }
    if (currentFormatting !== undefined) {
      change.currentFormatting = currentFormatting;
    }
    return change;
  });
  return changes.length > 0 ? changes : undefined;
}
var ADDED_MARK_KINDS = [
  "moveTo",
  "ins"
];
var REMOVED_MARK_KINDS = [
  "moveFrom",
  "del"
];
function parseParagraphMarkChange(pPr) {
  if (!pPr) {
    return;
  }
  const rPr = findChildByNamespaceUri(pPr, WORDPROCESSINGML_NAMESPACE_URIS, "rPr");
  if (!rPr) {
    return;
  }
  const records = new Map;
  for (const kind of PARAGRAPH_MARK_CHANGE_KINDS) {
    const element = findChildByNamespaceUri(rPr, WORDPROCESSINGML_NAMESPACE_URIS, kind);
    if (element)
      records.set(kind, element);
  }
  const added = ADDED_MARK_KINDS.find((kind) => records.has(kind));
  const kind = added ?? REMOVED_MARK_KINDS.find((removed) => records.has(removed));
  const element = kind === undefined ? undefined : records.get(kind);
  if (kind === undefined || element === undefined)
    return;
  const removal = added === undefined ? undefined : records.get("del") ?? records.get("moveFrom");
  return {
    kind,
    info: parseTrackedChangeInfo(element),
    ...parseParagraphMarkResolutionJoin(element),
    ...removal === undefined ? {} : {
      deletion: {
        info: parseTrackedChangeInfo(removal),
        ...records.has("del") ? {} : { kind: "moveFrom" }
      }
    }
  };
}
var parseParagraphMarkPropertyChange = (pPr, theme) => {
  const change = findChild(findChild(pPr, "w", "rPr"), "w", "rPrChange");
  if (change === null)
    return;
  const previous = findChild(change, "w", "rPr");
  const oldRun = parseRunProperties(previous, theme, RUN_PROPERTY_OWNERS.paragraphMarkOriginal);
  let runProperties = previous === null ? undefined : oldRun ?? {};
  if (omitsPreviousRunProperties(change) && (oldRun === undefined || Object.keys(oldRun).length === 0))
    runProperties = undefined;
  const runInWithNext = parseOnOffChild(previous, "w", "specVanish");
  const info = parsePropertyChangeInfo(change);
  const type = "paragraphMarkPropertyChange";
  if (runProperties === undefined && runInWithNext === undefined)
    return { type, info };
  return {
    type,
    info,
    previousFormatting: {
      ...runProperties === undefined ? {} : { runProperties },
      ...runInWithNext === undefined ? {} : { runInWithNext }
    }
  };
};
function pushTrackedChangeWrapper(params) {
  const before = params.contents.length;
  pushTrackedChangeWrapperRecord(params);
  const pushed = params.contents.at(-1);
  if (params.split !== undefined && params.contents.length > before && pushed !== undefined)
    splitPieces.set(pushed, params.split);
}
function pushTrackedChangeWrapperRecord({
  contents,
  type,
  info,
  resolutionJoins,
  content,
  preserveEmpty = false
}) {
  if (content.length === 0 && !preserveEmpty) {
    return;
  }
  const provenance = resolutionJoins === undefined ? {} : { resolutionJoins };
  if (type === "insertion") {
    contents.push({
      type: "insertion",
      info,
      content: [...content],
      ...provenance
    });
    return;
  }
  if (type === "deletion") {
    contents.push({
      type: "deletion",
      info,
      content: [...content],
      ...provenance
    });
    return;
  }
  if (type === "moveFrom") {
    contents.push({
      type: "moveFrom",
      info,
      content: [...content],
      ...provenance
    });
    return;
  }
  contents.push({ type: "moveTo", info, content: [...content], ...provenance });
}
function pushTrackedChangeSegments({
  contents,
  type,
  info,
  resolutionJoins,
  parsedContent,
  split
}) {
  const content = [];
  for (const item of parsedContent) {
    if (!EVERY_PARAGRAPH_CONTENT_IS_TRACKED_CHILD || !isTrackedChangeWrapperChild(item))
      panic(`A ${item.type} is not a tracked change child; the invariant that every paragraph content kind is one broke.`);
    content.push(item);
  }
  pushTrackedChangeWrapper({
    contents,
    type,
    info,
    resolutionJoins,
    content,
    preserveEmpty: true,
    ...split === undefined ? {} : { split }
  });
}
function pushInlineSdtSegments({
  contents,
  properties,
  parsedContent
}) {
  if (!parsedContent.some(isInlineSdtContent)) {
    contents.push({
      type: "inlineSdt",
      properties,
      content: []
    });
    contents.push(...parsedContent);
    return;
  }
  const segment = [];
  const pushSegment = () => {
    if (segment.length === 0) {
      return;
    }
    contents.push({
      type: "inlineSdt",
      properties,
      content: [...segment]
    });
    segment.length = 0;
  };
  for (const content of parsedContent) {
    if (isInlineSdtContent(content)) {
      segment.push(content);
      continue;
    }
    pushSegment();
    contents.push(content);
  }
  pushSegment();
}
function parseHyperlink(node, rels, styles, theme, media, rootXmlns, previews) {
  return parseHyperlinkFromModule(node, rels, styles, theme, media, rootXmlns, previews);
}
var HYPERLINK_REVISION_WRAPPERS = new Set([
  "del",
  "ins",
  "moveFrom",
  "moveTo"
]);
var OMML_NAMESPACE = "http://schemas.openxmlformats.org/officeDocument/2006/math";
var mathContentOf = (child) => {
  const namespace = getNamespaceUri(child);
  if (namespace === undefined || transitionalNamespaceOf(namespace) !== OMML_NAMESPACE) {
    return;
  }
  const equation = {
    type: "mathEquation",
    display: getLocalName(child.name) === "oMathPara" ? "block" : "inline",
    ommlXml: captureVerbatimXml(child)
  };
  const plainText = extractMathText(child);
  if (plainText) {
    equation.plainText = plainText;
  }
  return equation;
};
var holdsUnlinkable = (item) => !splitPieces.has(item) && holdsUnlinkableContent(item);
var linkedRevisionContent = (wrapped, linkOver) => {
  const content = [];
  let linked = [];
  const flushLinked = () => {
    if (linked.length === 0)
      return;
    const restored = sinkLiftedLink(linkOver(linked));
    if (!isTrackedChangeWrapperChild(restored))
      return panic("A restored hyperlink must remain tracked inline content");
    content.push(restored);
    linked = [];
  };
  for (const item of wrapped) {
    if (isHyperlinkContent(item) && !holdsUnlinkable(item)) {
      linked.push(item);
      continue;
    }
    flushLinked();
    switch (item.type) {
      case "inlineWrapper":
        content.push({
          ...item,
          content: linkedRevisionContent(item.content, linkOver)
        });
        break;
      case "insertion":
      case "deletion":
      case "moveFrom":
      case "moveTo": {
        const relinked = {
          ...item,
          content: linkedRevisionContent(item.content, linkOver)
        };
        const split = splitPieces.get(item);
        if (split !== undefined)
          splitPieces.set(relinked, split);
        content.push(relinked);
        break;
      }
      case "inlineSdt":
        return panic("An SDT under a hyperlink must retain its opaque source span");
      default:
        if (isTrackedChangeWrapperChild(item))
          content.push(item);
        break;
    }
  }
  flushLinked();
  return content;
};
var hoistRevision = (wrapper) => (child, { styles, theme, rels, media, previews, inScopeXmlns, items, linkOver }) => {
  const wrapped = parseParagraphContents(child, styles, theme, null, rels, media, previews, TRACKED_CHANGE_PARSE_CONTEXT[wrapper], inScopeXmlns, "hyperlink");
  const split = parseSplitResolutionPiece(child);
  const content = wrapped.length === 0 && split !== undefined ? [linkOver([])] : linkedRevisionContent(wrapped, linkOver);
  const resolutionJoins = parseResolutionJoins(child);
  items.push({
    type: "hoistedRevision",
    wrapper,
    info: parseTrackedChangeInfo(child),
    content,
    ...split === undefined ? {} : { split },
    ...resolutionJoins === undefined ? {} : { resolutionJoins }
  });
};
var HYPERLINK_REVISION_HOISTING_HANDLERS = {
  ...HYPERLINK_CHILD_HANDLERS,
  ins: hoistRevision("insertion"),
  del: hoistRevision("deletion"),
  moveFrom: hoistRevision("moveFrom"),
  moveTo: hoistRevision("moveTo")
};
var LINKED_WRAPPER_ELEMENTS = new Set(INLINE_WRAPPER_ELEMENTS);
var holdsFieldCharacter = (children) => children.some((child) => {
  const name = getLocalName(child.name);
  if (name === "r")
    return findWordprocessingChild(child, "fldChar") !== null;
  return LINKED_WRAPPER_ELEMENTS.has(name) && holdsFieldCharacter(getChildElements(child));
});
var holdsComplexField = (items) => items.some((item) => item.type === "complexField" || item.type === "inlineWrapper" && holdsComplexField(item.content));
var linkWithFields = (node, children, rels, styles, theme, media, rootXmlns, previews) => {
  if (!holdsFieldCharacter(children))
    return;
  const contents = parseParagraphContents(node, styles, theme, null, rels, media, previews, "default", rootXmlns, "hyperlink");
  const linked = [];
  for (const item of contents)
    if (isHyperlinkContent(item))
      linked.push(item);
  if (linked.length !== contents.length || linked.some(holdsUnlinkableContent) || !holdsComplexField(linked)) {
    previews.release(contents);
    return;
  }
  return { ...parseHyperlinkShell(node, rels), children: linked };
};
function parseHyperlinkParagraphContents(node, rels, styles, theme, media, rootXmlns, previews) {
  const children = getChildElements(node);
  if (!children.some((child) => HYPERLINK_REVISION_WRAPPERS.has(getLocalName(child.name)))) {
    const linkedFields = linkWithFields(node, children, rels, styles, theme, media, rootXmlns, previews);
    if (linkedFields !== undefined)
      return [linkedFields];
    return [
      parseHyperlink(node, rels, styles, theme, media, rootXmlns, previews)
    ];
  }
  const inScopeXmlns = mergeXmlnsDeclarations(rootXmlns, node);
  const shell = parseHyperlinkShell(node, rels);
  const linkOver = (linkChildren) => ({
    ...shell,
    children: [...linkChildren]
  });
  const items = [];
  const preserved = dispatchChildrenWithContext({
    element: node,
    container: "w:hyperlink",
    capturePosition: () => items.length,
    handlers: HYPERLINK_REVISION_HOISTING_HANDLERS,
    context: {
      push: (child) => {
        items.push(child);
      },
      styles,
      theme,
      rels,
      media,
      previews,
      inScopeXmlns,
      items,
      linkOver
    }
  });
  const contents = [];
  let plain = [];
  const flushPlain = () => {
    if (plain.length > 0) {
      contents.push(linkOver(plain));
      plain = [];
    }
  };
  for (const item of withPreservedChildren(items, preserved, preservedInlineCapture)) {
    if (item.type !== "hoistedRevision") {
      plain.push(item);
      continue;
    }
    flushPlain();
    pushTrackedChangeWrapper({
      contents,
      type: item.wrapper,
      info: item.info,
      content: item.content,
      preserveEmpty: true,
      split: item.split,
      resolutionJoins: item.resolutionJoins
    });
  }
  flushPlain();
  return contents;
}
function parseBookmarkStart(node) {
  return { ...parseBookmarkStartFromModule(node), ...parseKeptCutMarker(node) };
}
function parseBookmarkEnd(node) {
  return { ...parseBookmarkEndFromModule(node), ...parseKeptCutMarker(node) };
}
function parseSimpleField(node, styles, theme, rels, media, rootXmlns, previews) {
  const instruction = getAttribute(node, "w", "instr") ?? "";
  const fieldType = parseFieldType(instruction);
  const field = {
    type: "simpleField",
    instruction,
    fieldType,
    content: [],
    ...parseFieldState(node)
  };
  const inScopeXmlns = mergeXmlnsDeclarations(rootXmlns, node);
  const content = [];
  const preserved = dispatchChildrenWithContext({
    element: node,
    container: "w:fldSimple",
    capturePosition: () => content.length,
    handlers: SIMPLE_FIELD_CHILD_HANDLERS,
    context: {
      push: (child) => {
        content.push(child);
      },
      styles,
      theme,
      rels,
      media,
      previews,
      inScopeXmlns
    }
  });
  field.content = withPreservedChildren(content, preserved, preservedInlineCapture);
  return field;
}
var fieldInlineWrapper = (element) => (child, context) => {
  context.push(parseFieldInlineWrapper(element, child, context));
};
var fieldTrackedChange = (type) => (child, { push, styles, theme, rels, media, previews, inScopeXmlns }) => {
  const parsedContent = parseParagraphContents(child, styles, theme, null, rels, media, previews, TRACKED_CHANGE_PARSE_CONTEXT[type], inScopeXmlns);
  if (parsedContent.length === 0 || !parsedContent.every(isTrackedChangeWrapperChild)) {
    push(preserveInlineChild(child));
    return;
  }
  const contents = [];
  pushTrackedChangeWrapper({
    contents,
    type,
    info: parseTrackedChangeInfo(child),
    resolutionJoins: parseResolutionJoins(child),
    content: parsedContent,
    preserveEmpty: true
  });
  for (const content of contents) {
    if (!isSimpleFieldContent(content))
      panic("A parsed field revision must be a field child");
    push(content);
  }
};
var SIMPLE_FIELD_CHILD_HANDLERS = {
  r: (child, { push, styles, theme, rels, media, previews, inScopeXmlns }) => {
    const run = parseRun(child, styles, theme, rels, media, inScopeXmlns, previews);
    if (commentReferenceIdsOf(child).length > 0) {
      push({ ...preserveInlineChild(child), text: getRunText(run) });
      return;
    }
    push(run);
  },
  hyperlink: (child, { push, styles, theme, rels, media, previews, inScopeXmlns }) => {
    for (const content of parseHyperlinkParagraphContents(child, rels, styles, theme, media, inScopeXmlns, previews)) {
      if (!isSimpleFieldContent(content))
        panic("A parsed field hyperlink must be a field child");
      push(content);
    }
  },
  bdo: fieldInlineWrapper("bdo"),
  dir: fieldInlineWrapper("dir"),
  customXml: fieldInlineWrapper("customXml"),
  smartTag: fieldInlineWrapper("smartTag"),
  bookmarkEnd: CAPTURE,
  bookmarkStart: CAPTURE,
  commentRangeEnd: CAPTURE,
  commentRangeStart: CAPTURE,
  customXmlDelRangeEnd: CAPTURE,
  customXmlDelRangeStart: CAPTURE,
  customXmlInsRangeEnd: CAPTURE,
  customXmlInsRangeStart: CAPTURE,
  customXmlMoveFromRangeEnd: CAPTURE,
  customXmlMoveFromRangeStart: CAPTURE,
  customXmlMoveToRangeEnd: CAPTURE,
  customXmlMoveToRangeStart: CAPTURE,
  del: fieldTrackedChange("deletion"),
  fldData: CAPTURE,
  fldSimple: (child, { push }) => {
    push(preserveInlineChild(child));
  },
  ins: fieldTrackedChange("insertion"),
  moveFrom: fieldTrackedChange("moveFrom"),
  moveFromRangeEnd: CAPTURE,
  moveFromRangeStart: CAPTURE,
  moveTo: fieldTrackedChange("moveTo"),
  moveToRangeEnd: CAPTURE,
  moveToRangeStart: CAPTURE,
  permEnd: CAPTURE,
  permStart: CAPTURE,
  proofErr: CAPTURE,
  sdt: CAPTURE,
  subDoc: CAPTURE
};
var parseFieldInlineWrapper = (element, node, context) => {
  return inlineWrapperOf(element, node, parseParagraphContents(node, context.styles, context.theme, null, context.rels, context.media, context.previews, "default", context.inScopeXmlns));
};
var hasRunPayload = ({
  run,
  runElement,
  rels,
  media
}) => {
  if (runHoldsPayload(run)) {
    return true;
  }
  const { textBoxDrawings, vmlTextBoxes } = scanRunForTextBoxDrawings({
    xmlRun: runElement,
    claimedByRunParser: (pictElement) => isVmlPictParsedByRunParser(pictElement, rels, media)
  });
  return textBoxDrawings.length > 0 || vmlTextBoxes.length > 0;
};
var LEGACY_FORM_CHECKBOX_GLYPHS = {
  checked: "☒",
  unchecked: "☐"
};
var LEGACY_FORM_CHECKBOX_INSTRUCTION = "FORMCHECKBOX";
var beginFieldCharOf = (runElement) => findChildrenByNamespaceUri(runElement, WORDPROCESSINGML_NAMESPACE_URIS, "fldChar").find((fieldChar) => {
  const charType = getAttribute(fieldChar, "w", "fldCharType");
  return charType !== "separate" && charType !== "end";
});
function getLegacyFormCheckboxDisplay(fieldData) {
  const checkBox = fieldData ? findChild(fieldData, "w", "checkBox") : null;
  if (!checkBox) {
    return;
  }
  const checked = findChild(checkBox, "w", "checked");
  const defaultChecked = findChild(checkBox, "w", "default");
  let isChecked = defaultChecked ? parseBooleanElement(defaultChecked) : false;
  if (checked) {
    isChecked = parseBooleanElement(checked);
  }
  const explicitSize = parseNumericAttribute(findChild(checkBox, "w", "size"), "w", "val");
  const text = isChecked ? LEGACY_FORM_CHECKBOX_GLYPHS.checked : LEGACY_FORM_CHECKBOX_GLYPHS.unchecked;
  if (explicitSize === undefined) {
    return { text };
  }
  return {
    text,
    fontSize: explicitSize
  };
}
function createLegacyFormCheckboxResultRun(display, inheritedFormatting) {
  const run = {
    type: "run",
    content: [{ type: "text", text: display.text }]
  };
  const hasInheritedFormatting = inheritedFormatting !== undefined && Object.keys(inheritedFormatting).length > 0;
  if (display.fontSize !== undefined) {
    run.formatting = hasInheritedFormatting ? { ...inheritedFormatting, fontSize: display.fontSize } : { fontSize: display.fontSize };
  } else if (hasInheritedFormatting) {
    run.formatting = inheritedFormatting;
  }
  return run;
}
function isLegacyFormCheckboxInstruction(instruction) {
  const instructionName = instruction.trim().split(/\s+/u).at(0)?.toUpperCase();
  return instructionName === LEGACY_FORM_CHECKBOX_INSTRUCTION;
}
var PARAGRAPH_PROPERTIES_OWNER = ownedElsewhere({
  container: "run-level-content",
  child: "pPr",
  reader: "paragraphProperties#parseParagraphProperties"
});
var SMART_TAG_PROPERTIES_OWNER = ownedElsewhere({
  container: "run-level-content",
  child: "smartTagPr",
  reader: "inlineWrapperParser#inlineWrapperOf"
});
var CUSTOM_XML_PROPERTIES_OWNER = ownedElsewhere({
  container: "run-level-content",
  child: "customXmlPr",
  reader: "inlineWrapperParser#inlineWrapperOf"
});
var fieldSourceElements = new WeakMap;
var tabRunSources = new WeakMap;
var followsListNumberField = (contents) => {
  for (let index = contents.length - 1;index >= 0; index -= 1) {
    const item = contents[index];
    if (item === undefined || isListNumberGapMarker(item)) {
      continue;
    }
    return item.type === "complexField" && fieldSourceElements.has(item);
  }
  return false;
};
var sourceMarkupOf = (item) => {
  if (item.type === "run") {
    const element = tabRunSources.get(item);
    return element ? captureVerbatimXml(element) : undefined;
  }
  const elements = fieldSourceElements.get(item);
  return elements && elements.length > 0 ? elements.map((element) => captureVerbatimXml(element)).join("") : undefined;
};
var splitAroundFieldStructure = (run, opensField, afterSeparator) => {
  const leading = [];
  const result = [];
  const trailing = [];
  let region = "code";
  if (opensField)
    region = "leading";
  else if (afterSeparator)
    region = "result";
  for (const content of run.content) {
    if (content.type === "fieldChar") {
      if (content.charType === "begin")
        region = "code";
      else if (content.charType === "separate")
        region = "result";
      else
        region = "trailing";
      continue;
    }
    if (region === "leading")
      leading.push(content);
    else if (region === "result")
      result.push(content);
    else if (region === "trailing")
      trailing.push(content);
  }
  return { leading, result, trailing };
};
var isHiddenByOpenFieldCode = (scan) => scan.codeDepthStack.some((pastSeparator) => !pastSeparator);
var hiddenRunCaptureOf = (runElement, formatting) => ({
  type: "run",
  content: getChildElements(runElement).filter((child) => getLocalName(child.name) !== "rPr").map((child) => preserveRunChild(child)),
  ...formatting && Object.keys(formatting).length > 0 ? { formatting } : {}
});
var hiddenSegmentCaptureOf = (runElement, formatting, segment) => {
  const children = [];
  let beforeBegin = true;
  let afterEnd = false;
  for (const child of getChildElements(runElement)) {
    const name = getLocalName(child.name);
    if (name === "rPr")
      continue;
    if (name === "fldChar") {
      const charType = getAttribute(child, "w", "fldCharType");
      if (charType === "end")
        afterEnd = true;
      else if (charType !== "separate")
        beforeBegin = false;
      continue;
    }
    if (segment === "leading" ? beforeBegin : afterEnd)
      children.push(child);
  }
  return {
    type: "run",
    content: children.map((child) => preserveRunChild(child)),
    ...formatting && Object.keys(formatting).length > 0 ? { formatting } : {}
  };
};
var FIELD_TRANSPARENT_CHILDREN = new Set([
  "r",
  "pPr",
  "smartTagPr",
  "customXmlPr",
  "bookmarkStart",
  "bookmarkEnd",
  "commentRangeStart",
  "commentRangeEnd",
  "moveFromRangeStart",
  "moveFromRangeEnd",
  "moveToRangeStart",
  "moveToRangeEnd",
  "proofErr",
  "permStart",
  "permEnd",
  "customXmlDelRangeStart",
  "customXmlDelRangeEnd",
  "customXmlInsRangeStart",
  "customXmlInsRangeEnd",
  "customXmlMoveFromRangeStart",
  "customXmlMoveFromRangeEnd",
  "customXmlMoveToRangeStart",
  "customXmlMoveToRangeEnd"
]);
var isWordprocessingChild = (child) => {
  const namespace = getNamespaceUri(child);
  return namespace === undefined || WORDPROCESSINGML_NAMESPACE_URIS.has(namespace);
};
var assembledFieldBeginsOf = (container) => {
  const assembled = new Set;
  const open = [];
  for (const child of getChildElements(container)) {
    const wordprocessing = isWordprocessingChild(child);
    const localName = getLocalName(child.name);
    if (!wordprocessing || localName !== "r") {
      if (!wordprocessing || !FIELD_TRANSPARENT_CHILDREN.has(localName)) {
        open.length = 0;
      }
      continue;
    }
    let hasBegin = false;
    let hasEnd = false;
    for (const runChild of getChildElements(child)) {
      if (getLocalName(runChild.name) !== "fldChar" || !isWordprocessingChild(runChild)) {
        continue;
      }
      const charType = getAttribute(runChild, "w", "fldCharType");
      if (charType === "end") {
        hasEnd = true;
      } else if (charType !== "separate") {
        hasBegin = true;
      }
    }
    if (hasBegin) {
      open.push(child);
    }
    if (hasEnd && open.length > 0) {
      const closed = open.pop();
      if (closed !== undefined && open.length === 0 && !findWordprocessingChild(beginFieldCharOf(closed), "fldData")) {
        assembled.add(closed);
      }
    }
  }
  return assembled;
};
var paragraphInlineWrapper = (element) => (child, {
  styles,
  theme,
  rels,
  media,
  previews,
  trackedContext,
  inScopeXmlns,
  inlineScope,
  contents
}) => {
  const wrapper = inlineWrapperOf(element, child, parseParagraphContents(child, styles, theme, null, rels, media, previews, trackedContext, mergeXmlnsDeclarations(inScopeXmlns, child), inlineScope));
  tagSplitPiece(child, wrapper);
  contents.push(wrapper);
};
var PARAGRAPH_CONTENT_UNDECLARED = {
  AlternateContent: (child, {
    contents,
    styles,
    theme,
    rels,
    media,
    previews,
    trackedContext,
    inScopeXmlns,
    inlineScope
  }) => {
    const selectedBranch = selectAlternateContentBranch(child);
    if (selectedBranch) {
      contents.push(...parseParagraphContents(selectedBranch, styles, theme, null, rels, media, previews, trackedContext, mergeXmlnsDeclarations(inScopeXmlns, child), inlineScope));
    }
  }
};
var PARAGRAPH_CONTENT_UNDECLARED_NAMESPACES = {
  [OMML_NAMESPACE]: (child, { contents }) => {
    const equation = mathContentOf(child);
    if (equation !== undefined) {
      contents.push(equation);
    }
  }
};
var trackedParagraphRevision = (type) => (child, {
  contents,
  styles,
  theme,
  rels,
  media,
  previews,
  inScopeXmlns,
  inlineScope
}) => {
  const resolutionJoins = parseResolutionJoins(child);
  const split = parseSplitResolutionPiece(child);
  const parsedContent = parseParagraphContents(child, styles, theme, null, rels, media, previews, TRACKED_CHANGE_PARSE_CONTEXT[type], inScopeXmlns, inlineScope);
  pushTrackedChangeSegments({
    contents,
    type,
    info: parseTrackedChangeInfo(child),
    resolutionJoins,
    parsedContent,
    split
  });
};
var PARAGRAPH_CONTENT_HANDLERS = {
  r: (child, {
    contents,
    styles,
    theme,
    rels,
    media,
    previews,
    trackedContext,
    inScopeXmlns,
    scan
  }) => {
    const runElement = trackedContext === "deletion" ? normalizeDeletionContentElement(child) : child;
    const run = parseRun(runElement, styles, theme, rels, media, inScopeXmlns, previews);
    const commentReferenceIds = commentReferenceIdsOf(runElement);
    let hasFieldBegin = false;
    let beginFieldState = {};
    const beginFieldData = findWordprocessingChild(beginFieldCharOf(runElement), "ffData");
    const beginFallbackDisplay = getLegacyFormCheckboxDisplay(beginFieldData);
    let hasFieldSeparate = false;
    let hasFieldEnd = false;
    let endOriginalValue;
    let instrText = "";
    for (const content of run.content) {
      if (content.type === "fieldChar") {
        if (content.charType === "begin") {
          hasFieldBegin = true;
          beginFieldState = fieldStateOf(content);
        } else if (content.charType === "separate") {
          hasFieldSeparate = true;
        } else {
          hasFieldEnd = true;
          if (content.originalValue !== undefined) {
            endOriginalValue = content.originalValue;
          }
        }
      } else if (content.type === "instrText") {
        instrText += content.text;
      }
    }
    const rawHasFieldBegin = hasFieldBegin;
    if (rawHasFieldBegin) {
      scan.codeDepthStack.push(false);
    }
    if (hasFieldSeparate && scan.codeDepthStack.length > 0) {
      scan.codeDepthStack[scan.codeDepthStack.length - 1] = true;
    }
    if (hasFieldBegin) {
      scan.assembledFieldBegins ??= assembledFieldBeginsOf(scan.container);
      if (!scan.assembledFieldBegins.has(child)) {
        hasFieldBegin = false;
      }
    }
    if (hasFieldBegin) {
      if (scan.inComplexField) {
        contents.push(...scan.complexFieldOpenRuns);
        scan.inComplexField = false;
      }
      scan.inComplexField = true;
      scan.afterSeparator = false;
      scan.complexFieldInstr = "";
      scan.complexFieldCodeRuns = [];
      scan.complexFieldResultRuns = [];
      scan.complexFieldOpenRuns = [];
      scan.complexFieldSourceRuns = [];
      scan.complexFieldState = beginFieldState;
      scan.complexFieldDataXml = beginFieldData ? captureVerbatimXml(beginFieldData) : undefined;
      scan.complexFieldFallbackDisplay = beginFallbackDisplay;
      scan.complexFieldFormatting = run.formatting;
      scan.complexFieldBaseDepth = scan.codeDepthStack.length;
    }
    const isNestedField = scan.codeDepthStack.length > scan.complexFieldBaseDepth;
    if (hasFieldEnd && scan.codeDepthStack.length > 0) {
      scan.codeDepthStack.pop();
    }
    if (scan.inComplexField) {
      const split = isNestedField ? undefined : splitAroundFieldStructure(run, hasFieldBegin, scan.afterSeparator);
      if (split && split.leading.length > 0) {
        const hiddenBefore = scan.codeDepthStack.slice(0, scan.complexFieldBaseDepth - 1).some((pastSeparator) => !pastSeparator);
        contents.push(hiddenBefore ? hiddenSegmentCaptureOf(runElement, run.formatting, "leading") : { ...run, content: split.leading });
      }
      if (split && (split.leading.length > 0 || split.trailing.length > 0)) {
        scan.complexFieldSourceRuns = null;
      }
      scan.complexFieldOpenRuns.push(withLooseFieldMarkupPreserved(run, runElement));
      if (commentReferenceIds.length > 0 || trackedContext === "deletion") {
        scan.complexFieldSourceRuns = null;
      } else if (scan.complexFieldSourceRuns !== null) {
        scan.complexFieldSourceRuns.push(runElement);
      }
      if (instrText && !(isNestedField && scan.afterSeparator)) {
        scan.complexFieldInstr += instrText;
      }
      const captureIsEmpty = !scan.complexFieldFormatting || Object.keys(scan.complexFieldFormatting).length === 0;
      if (captureIsEmpty && run.formatting && Object.keys(run.formatting).length > 0) {
        scan.complexFieldFormatting = run.formatting;
      }
      let inFieldCodeRegion = !hasFieldBegin && !scan.afterSeparator;
      const fieldCodeContent = [];
      for (const content of run.content) {
        if (content.type === "fieldChar") {
          if (isNestedField) {
            if (inFieldCodeRegion) {
              fieldCodeContent.push(content);
            }
            continue;
          }
          inFieldCodeRegion = content.charType === "begin";
          continue;
        }
        if (inFieldCodeRegion) {
          fieldCodeContent.push(content);
        }
      }
      if (fieldCodeContent.length > 0) {
        scan.complexFieldCodeRuns.push(fieldCodeContent.length === run.content.length ? run : { ...run, content: fieldCodeContent });
      }
      if (hasFieldSeparate && !isNestedField) {
        scan.afterSeparator = true;
      }
      const ownStructure = !isNestedField && (hasFieldSeparate || hasFieldEnd);
      if (scan.afterSeparator && !ownStructure) {
        let resultRun = run;
        if (isHiddenByOpenFieldCode(scan))
          resultRun = hiddenRunCaptureOf(runElement, run.formatting);
        else if (isNestedField)
          resultRun = withLooseFieldMarkupPreserved(run, runElement);
        scan.complexFieldResultRuns.push(resultRun);
      } else if (ownStructure && split && split.result.length > 0) {
        scan.complexFieldResultRuns.push(isHiddenByOpenFieldCode(scan) ? hiddenRunCaptureOf(runElement, run.formatting) : { ...run, content: split.result });
      }
      if (hasFieldEnd && !isNestedField) {
        let resultRuns = scan.complexFieldResultRuns;
        let resultIsFallback = false;
        if (resultRuns.length === 0 && scan.complexFieldFallbackDisplay !== undefined && isLegacyFormCheckboxInstruction(scan.complexFieldInstr)) {
          resultRuns = [
            createLegacyFormCheckboxResultRun(scan.complexFieldFallbackDisplay, scan.complexFieldFormatting)
          ];
          resultIsFallback = true;
        }
        if (resultRuns.length === 0 && !scan.afterSeparator && endOriginalValue !== undefined) {
          resultRuns = [
            {
              type: "run",
              content: [{ type: "text", text: endOriginalValue }]
            }
          ];
        }
        const complexField = {
          type: "complexField",
          instruction: scan.complexFieldInstr,
          fieldType: parseFieldType(scan.complexFieldInstr),
          fieldCode: scan.complexFieldCodeRuns,
          fieldResult: resultRuns,
          ...scan.complexFieldState
        };
        if (scan.complexFieldDataXml !== undefined) {
          complexField.formFieldDataXml = scan.complexFieldDataXml;
        }
        if (resultIsFallback) {
          complexField.fieldResultIsFallback = true;
        }
        if (scan.complexFieldFormatting) {
          complexField.formatting = scan.complexFieldFormatting;
        }
        if (scan.complexFieldSourceRuns !== null && isListNumberField(complexField)) {
          fieldSourceElements.set(complexField, scan.complexFieldSourceRuns);
        }
        contents.push(complexField);
        if (split && split.trailing.length > 0) {
          contents.push(isHiddenByOpenFieldCode(scan) ? hiddenSegmentCaptureOf(runElement, run.formatting, "trailing") : { ...run, content: split.trailing });
        }
        for (const id of commentReferenceIds) {
          contents.push({ type: "commentReference", id });
        }
        scan.inComplexField = false;
      }
    } else if (commentReferenceIds.length > 0) {
      if (runHoldsPayload(run)) {
        contents.push(withLooseFieldMarkupPreserved(run, runElement));
      }
      for (const id of commentReferenceIds) {
        contents.push({ type: "commentReference", id });
      }
    } else if (isHiddenByOpenFieldCode(scan)) {
      if (hasRunPayload({ run, runElement, rels, media })) {
        contents.push({
          type: "preservedInline",
          xml: captureVerbatimXml(runElement),
          text: ""
        });
      }
    } else {
      if (hasRunPayload({ run, runElement, rels, media })) {
        const kept = withLooseFieldMarkupPreserved(run, runElement);
        if (isTabOnlyRun(kept) && trackedContext !== "deletion" && followsListNumberField(contents)) {
          tabRunSources.set(kept, runElement);
        }
        contents.push(kept);
      }
    }
  },
  hyperlink: (child, {
    contents,
    styles,
    theme,
    rels,
    media,
    previews,
    inScopeXmlns,
    trackedContext
  }) => {
    const linkElement = trackedContext === "deletion" ? normalizeDeletionContentElement(child) : child;
    contents.push(...parseHyperlinkParagraphContents(linkElement, rels, styles, theme, media, inScopeXmlns, previews));
  },
  bookmarkStart: (child, { contents }) => {
    contents.push(parseBookmarkStart(child));
  },
  bookmarkEnd: (child, { contents }) => {
    contents.push(parseBookmarkEnd(child));
  },
  fldSimple: (child, {
    contents,
    styles,
    theme,
    rels,
    media,
    previews,
    inScopeXmlns,
    trackedContext,
    scan
  }) => {
    const fieldElement = trackedContext === "deletion" ? normalizeDeletionContentElement(child) : child;
    if (isHiddenByOpenFieldCode(scan)) {
      contents.push({
        type: "preservedInline",
        xml: captureVerbatimXml(fieldElement),
        text: ""
      });
      return;
    }
    contents.push(parseSimpleField(fieldElement, styles, theme, rels, media, inScopeXmlns, previews));
  },
  pPr: PARAGRAPH_PROPERTIES_OWNER,
  customXml: paragraphInlineWrapper("customXml"),
  proofErr: CAPTURE,
  permStart: CAPTURE,
  permEnd: CAPTURE,
  subDoc: CAPTURE,
  customXmlDelRangeEnd: CAPTURE,
  customXmlDelRangeStart: CAPTURE,
  customXmlInsRangeEnd: CAPTURE,
  customXmlInsRangeStart: CAPTURE,
  customXmlMoveFromRangeEnd: CAPTURE,
  customXmlMoveFromRangeStart: CAPTURE,
  customXmlMoveToRangeEnd: CAPTURE,
  customXmlMoveToRangeStart: CAPTURE,
  smartTagPr: SMART_TAG_PROPERTIES_OWNER,
  customXmlPr: CUSTOM_XML_PROPERTIES_OWNER,
  sdt: (child, {
    contents,
    styles,
    theme,
    rels,
    media,
    previews,
    trackedContext,
    inScopeXmlns,
    inlineScope
  }) => {
    if (inlineScope === "hyperlink") {
      contents.push(preserveLinkedSdt(child));
      return;
    }
    const sdtPr = findWordprocessingChild(child, "sdtPr");
    const sdtEndPr = findWordprocessingChild(child, "sdtEndPr");
    const sdtContentEl = findWordprocessingChild(child, "sdtContent");
    const sdtInScopeXmlns = mergeXmlnsDeclarations(inScopeXmlns, child);
    const sdtParsed = sdtContentEl ? parseParagraphContents(sdtContentEl, styles, theme, null, rels, media, previews, trackedContext, sdtInScopeXmlns, inlineScope) : [];
    const properties = parseSdtProperties(sdtPr, sdtEndPr);
    const captured = captureSdtSiblingMarkers(child);
    if (captured.before.length > 0) {
      properties.rawSdtChildrenBeforeContent = captured.before;
    }
    if (captured.after.length > 0) {
      properties.rawSdtChildrenAfterContent = captured.after;
    }
    pushInlineSdtSegments({
      contents,
      properties,
      parsedContent: sdtParsed
    });
  },
  ins: trackedParagraphRevision("insertion"),
  del: trackedParagraphRevision("deletion"),
  moveFrom: trackedParagraphRevision("moveFrom"),
  moveTo: trackedParagraphRevision("moveTo"),
  smartTag: paragraphInlineWrapper("smartTag"),
  moveFromRangeStart: (child, { contents }) => {
    contents.push({
      type: "moveFromRangeStart",
      ...parseMoveBookmarkMarker(child),
      ...parseKeptCutMarker(child)
    });
  },
  moveFromRangeEnd: (child, { contents }) => {
    contents.push({
      type: "moveFromRangeEnd",
      ...parseMarkupRangeMarker(child),
      ...parseCopyOriginMarker(child),
      ...parseKeptCutMarker(child)
    });
  },
  moveToRangeStart: (child, { contents }) => {
    contents.push({
      type: "moveToRangeStart",
      ...parseMoveBookmarkMarker(child),
      ...parseKeptCutMarker(child)
    });
  },
  moveToRangeEnd: (child, { contents }) => {
    contents.push({
      type: "moveToRangeEnd",
      ...parseMarkupRangeMarker(child),
      ...parseCopyOriginMarker(child),
      ...parseKeptCutMarker(child)
    });
  },
  commentRangeStart: (child, { contents }) => {
    contents.push({
      type: "commentRangeStart",
      ...parseMarkupRangeMarker(child),
      ...parseKeptCutMarker(child)
    });
  },
  commentRangeEnd: (child, { contents }) => {
    contents.push({
      type: "commentRangeEnd",
      ...parseMarkupRangeMarker(child),
      ...parseKeptCutMarker(child)
    });
  },
  bdo: paragraphInlineWrapper("bdo"),
  dir: paragraphInlineWrapper("dir")
};
function parseParagraphContents(paraElement, styles, theme, _numbering, rels, media, previews, trackedContext = "default", rootXmlns = {}, inlineScope = "paragraph", fieldSeparators = []) {
  const contents = [];
  const inScopeXmlns = mergeXmlnsDeclarations(rootXmlns, paraElement);
  const scan = {
    inComplexField: false,
    complexFieldInstr: "",
    complexFieldCodeRuns: [],
    complexFieldResultRuns: [],
    complexFieldOpenRuns: [],
    complexFieldSourceRuns: null,
    afterSeparator: false,
    complexFieldState: {},
    complexFieldDataXml: undefined,
    complexFieldFallbackDisplay: undefined,
    complexFieldFormatting: undefined,
    container: paraElement,
    assembledFieldBegins: undefined,
    codeDepthStack: fieldSeparators,
    complexFieldBaseDepth: 0
  };
  const preserved = dispatchChildrenWithContext({
    element: paraElement,
    container: "run-level-content",
    capturePosition: () => contents.length,
    undeclared: PARAGRAPH_CONTENT_UNDECLARED,
    undeclaredNamespaces: PARAGRAPH_CONTENT_UNDECLARED_NAMESPACES,
    handlers: PARAGRAPH_CONTENT_HANDLERS,
    context: {
      styles,
      theme,
      rels,
      media,
      previews,
      trackedContext,
      inlineScope,
      inScopeXmlns,
      contents,
      scan
    }
  });
  if (scan.inComplexField) {
    contents.push(...scan.complexFieldOpenRuns);
  }
  return joinSplitRevisionPieces(withPreservedChildren(contents, preserved, preservedInlineCapture));
}
var joinSplitRevisionPieces = (source) => {
  const contents = source.map(sinkLiftedLink);
  if (!contents.some((item) => splitPieces.has(item)))
    return source;
  const out = [];
  for (let index = 0;index < contents.length; index += 1) {
    const first = contents[index];
    if (first === undefined)
      continue;
    const split = splitPieces.get(first);
    if (split?.piece !== 0 || !isSplittable(first) || split.pieces === 1 && first.type === "inlineWrapper") {
      out.push(first);
      continue;
    }
    if (split.pieces === 1 && first.type !== "inlineWrapper") {
      const { resolutionJoins: _pieceJoins, ...owner } = first;
      const whole = {
        ...owner,
        ...split.joins === undefined ? {} : { resolutionJoins: split.joins }
      };
      splitPieces.set(whole, split);
      out.push(whole);
      continue;
    }
    const pieces = contents.slice(index, index + split.pieces);
    const lined = pieces.length === split.pieces && pieces.every((piece, ordinal) => {
      const own = splitPieces.get(piece);
      return own?.piece === ordinal && own.pieces === split.pieces && isSplittable(piece) && samePieceOwner(first, piece);
    });
    if (!lined) {
      out.push(first);
      continue;
    }
    const joined = [];
    for (const piece of pieces)
      if (isSplittable(piece))
        joined.push(...piece.content);
    if (first.type === "inlineWrapper") {
      out.push({ ...first, content: joinSplitRevisionPieces(joined) });
      index += split.pieces - 1;
      continue;
    }
    const content = joinSplitRevisionPieces(joined).filter(isTrackedChangeWrapperChild);
    const { resolutionJoins: _pieceJoins, ...rest } = first;
    out.push({
      ...rest,
      content,
      ...split.joins === undefined ? {} : { resolutionJoins: split.joins }
    });
    index += split.pieces - 1;
  }
  return out;
};
var sinkLiftedLink = (item) => {
  if (item.type !== "hyperlink")
    return item;
  const [only, ...rest] = item.children;
  if (only === undefined || rest.length > 0 || !splitPieces.has(only))
    return item;
  if (!isSplittable(only))
    return item;
  const sunk = {
    ...only,
    content: [
      sinkLiftedLink({
        ...item,
        children: [...only.content]
      })
    ]
  };
  splitPieces.set(sunk, splitPieces.get(only));
  return sunk;
};
var isSplittable = (item) => isTrackedRunChange(item) || item.type === "inlineWrapper";
var samePieceOwner = (first, piece) => {
  if (first.type !== piece.type)
    return false;
  if (first.type === "inlineWrapper" || piece.type === "inlineWrapper") {
    const { content: _first, ...firstOwner } = first;
    const { content: _piece, ...pieceOwner } = piece;
    return JSON.stringify(firstOwner) === JSON.stringify(pieceOwner);
  }
  return first.info.author === piece.info.author && first.info.date === piece.info.date;
};
var isTrackedRunChange = (item) => item.type === "insertion" || item.type === "deletion" || item.type === "moveFrom" || item.type === "moveTo";
var commentReferenceIdsOf = (runElement) => findChildrenByNamespaceUri(runElement, WORDPROCESSINGML_NAMESPACE_URIS, "commentReference").flatMap((reference) => {
  const id = Number.parseInt(getAttribute(reference, "w", "id") ?? "", 10);
  return Number.isFinite(id) ? [id] : [];
});
var PARAGRAPH_ATTRIBUTES = new Set([
  "paraId",
  "textId",
  "reviewCarrier",
  EMPTY_MARK_PROPERTIES_ATTRIBUTE
]);
function parseParagraph(node, styles, theme, numbering, rels = null, media = null, options) {
  const paragraph = {
    type: "paragraph",
    content: []
  };
  const paraId = paraIdAttribute(node);
  if (paraId && isValidHexId(paraId)) {
    paragraph.paraId = paraIdInRange(paraId);
  } else {
    readUnnamedParagraphId(paragraph, node);
  }
  const textId = textIdAttribute(node);
  if (textId && isValidHexId(textId)) {
    paragraph.textId = paraIdInRange(textId);
  }
  const remainder = attributeRemainder({
    element: node,
    modelled: PARAGRAPH_ATTRIBUTES
  });
  if (remainder) {
    paragraph.preservedAttributes = remainder;
  }
  if (getAttributeByNamespaceUri(node, FOLIO_REVIEW_HISTORY_NAMESPACES, "reviewCarrier") === REVIEW_CARRIERS.TERMINAL_TABLE) {
    paragraph.reviewCarrier = REVIEW_CARRIERS.TERMINAL_TABLE;
  }
  if (!options?.inHeaderFooter && paragraphStartsWithRenderedPageBreak(node)) {
    paragraph.renderedPageBreakBefore = true;
  }
  const pPr = findChild(node, "w", "pPr");
  if (pPr) {
    const formattingResult = parseParagraphProperties(pPr, theme);
    if (formattingResult !== undefined) {
      paragraph.formatting = formattingResult;
    }
    const propertyChangesResult = parseParagraphPropertyChanges(pPr, theme, paragraph.formatting);
    if (propertyChangesResult !== undefined) {
      paragraph.propertyChanges = propertyChangesResult;
    }
    const pPrMarkResult = parseParagraphMarkChange(pPr);
    if (pPrMarkResult !== undefined) {
      paragraph.pPrMark = pPrMarkResult;
    }
    const markPropertyChange = parseParagraphMarkPropertyChange(pPr, theme);
    if (markPropertyChange !== undefined)
      paragraph.markPropertyChange = markPropertyChange;
    const sectPr = findChild(pPr, "w", "sectPr");
    if (sectPr) {
      paragraph.sectionProperties = parseSectionProperties(sectPr);
    }
  }
  restoreEmptyMarkProperties(paragraph, node);
  const rawContent = parseParagraphContents(node, styles, theme, numbering, rels, media, options?.previews ?? standalonePreviewLedger(), "default", options?.rootXmlns ?? {}, "paragraph", options?.fieldSeparators);
  const consolidated = (content) => {
    const cut = paragraphKeptCutsFromChanges(content, versionOneKeptMarkers, legacyKeptCutPiece);
    return options?.runConsolidation === "deferred" ? cut : consolidateParagraphContent(cut);
  };
  paragraph.content = consolidated(rawContent);
  const paragraphFormatting = paragraph.formatting;
  const directNumPr = paragraphFormatting?.numPr;
  const styleNumPr = paragraphFormatting?.styleId && styles ? styles.get(paragraphFormatting.styleId)?.pPr?.numPr : undefined;
  const numPrFromStyle = styleNumPr !== undefined && (directNumPr === undefined || directNumPr.kind === "levelOnly");
  let effectiveNumPr = directNumPr;
  if (paragraphFormatting && numPrFromStyle) {
    effectiveNumPr = mergeParagraphNumbering(styleNumPr, directNumPr);
    paragraphFormatting.numPrFromStyle = styleNumPr;
  }
  const resolvedNumbering = resolveParagraphNumbering(effectiveNumPr);
  if (numbering) {
    if (resolvedNumbering.kind === "reference") {
      const { numId, ilvl } = resolvedNumbering;
      const level = numbering.getLevel(numId, ilvl);
      const listRendering = level ? computeListRendering({ numId, ilvl }, numbering) : null;
      if (level && listRendering !== null) {
        const fold = rawContent.some((item) => item.type === "complexField") ? foldListNumberFields(rawContent, sourceMarkupOf) : { content: rawContent, cached: [], fieldCount: 0 };
        const markerShowsFields = !listRendering.isBullet && level.lvlText !== "" && !level.lvlText.includes("\t");
        if (fold.cached.length > 0 && markerShowsFields) {
          paragraph.content = consolidated(fold.content);
          listRendering.foldedMarkerSuffix = fold.cached.join(" ");
          listRendering.marker = `${listRendering.marker}	${listRendering.foldedMarkerSuffix}`;
          const nextLevel = numbering.getLevel(numId, ilvl + 1);
          if (nextLevel?.pPr?.hangingIndent === true && nextLevel.pPr.indentFirstLine !== undefined) {
            const hangingTwips = -nextLevel.pPr.indentFirstLine;
            if (hangingTwips > 0) {
              listRendering.markerSecondSlotOffsetTwips = hangingTwips;
            }
          }
        }
        if (fold.fieldCount > 0) {
          listRendering.implicitChildLevelAdvances = fold.fieldCount;
        }
        paragraph.listRendering = listRendering;
        const styleId = paragraph.formatting?.styleId ?? (styles ? resolveDefaultParagraphStyle(styles.values())?.styleId : undefined);
        const styleInd = styleChainInd(styleId, styles);
        const bindingInd = numPrFromStyle ? (styleId ? styles?.get(styleId)?.pPr?.numberingStyleIndentOverrides : undefined) ?? styleInd : { left: false, firstLine: false };
        if (level.pPr) {
          if (!paragraph.formatting) {
            paragraph.formatting = {};
          }
          const directInd = pPr ? findChild(pPr, "w", "ind") : null;
          const hasDirectLeft = hasAttributeAnySpelling(directInd, "CT_Ind @left");
          const hasDirectFirstLineOrHanging = parseNumericAttribute(directInd, "w", "firstLine") !== undefined || parseNumericAttribute(directInd, "w", "hanging") !== undefined;
          if (!hasDirectLeft && !bindingInd.left && level.pPr.indentLeft !== undefined && (level.pPr.indentLeft !== 0 || styleInd.left)) {
            paragraph.formatting.indentLeft = level.pPr.indentLeft;
          }
          if (!hasDirectFirstLineOrHanging && !bindingInd.firstLine && numberingLevelHasMarkerSlot(level) && (level.pPr.indentFirstLine !== 0 || styleInd.firstLine)) {
            if (level.pPr.indentFirstLine !== undefined) {
              paragraph.formatting.indentFirstLine = level.pPr.indentFirstLine;
            }
            if (level.pPr.hangingIndent !== undefined) {
              paragraph.formatting.hangingIndent = level.pPr.hangingIndent;
            }
          }
        }
      }
    }
  }
  if (pPr) {
    assignParagraphPropertySource(paragraph, captureParagraphPropertySource(pPr, paragraph));
  }
  return paragraph;
}
function styleChainInd(styleId, styles) {
  const result = { left: false, firstLine: false };
  if (!styleId || !styles) {
    return result;
  }
  const seen = new Set;
  let current = styleId;
  while (current && !seen.has(current)) {
    seen.add(current);
    const style = styles.get(current);
    if (!style) {
      break;
    }
    const p = style.pPr;
    if (p) {
      result.left ||= p.indentLeft !== undefined;
      result.firstLine ||= p.indentFirstLine !== undefined || p.hangingIndent !== undefined;
    }
    if (result.left && result.firstLine || p?.numPr?.kind === "none") {
      break;
    }
    current = style.basedOn;
  }
  return result;
}
var getRunContentText = (content) => {
  switch (content.type) {
    case "text":
      return content.text;
    case "tab":
      return "\t";
    case "break":
      return content.breakType === "page" ? "\f" : `
`;
    case "noBreakHyphen":
      return "‑";
    case "softHyphen":
      return "­";
    case "preservedXml":
      return content.text;
    case "drawing":
    case "endnoteRef":
    case "fieldChar":
    case "footnoteRef":
    case "instrText":
    case "noteMarker":
    case "renderedPageBreak":
    case "shape":
    case "symbol":
      return "";
    default: {
      const unsupported = content;
      return panic(`Unsupported run content in plain-text extraction: ${JSON.stringify(unsupported)}`);
    }
  }
};
var getRunText = (run) => {
  if (run.formatting?.hidden === true) {
    return "";
  }
  return run.content.map(getRunContentText).join("");
};
var getHyperlinkText = (hyperlink) => hyperlink.children.map((child) => {
  switch (child.type) {
    case "run":
      return getRunText(child);
    case "bookmarkStart":
    case "bookmarkEnd":
    case "commentRangeStart":
    case "commentRangeEnd":
    case "commentReference":
    case "moveFromRangeStart":
    case "moveFromRangeEnd":
    case "moveToRangeStart":
    case "moveToRangeEnd":
      return "";
    case "preservedInline":
      return child.text;
    case "inlineWrapper":
      return child.content.map(getParagraphContentText).join("");
    case "complexField":
      return getParagraphContentText(child);
    default: {
      const unsupported = child;
      return panic(`Unsupported hyperlink child in plain-text extraction: ${JSON.stringify(unsupported)}`);
    }
  }
}).join("");
var getParagraphContentText = (content) => {
  switch (content.type) {
    case "run":
      return getRunText(content);
    case "hyperlink":
      return getHyperlinkText(content);
    case "simpleField":
      return content.content.map(getParagraphContentText).join("");
    case "complexField":
      return content.fieldResult.map(getRunText).join("");
    case "inlineSdt":
      return content.content.map(getParagraphContentText).join("");
    case "insertion":
    case "moveTo":
    case "inlineWrapper":
      return content.content.map(getParagraphContentText).join("");
    case "deletion":
    case "moveFrom":
      return "";
    case "mathEquation":
      return content.plainText ?? "";
    case "preservedInline":
      return content.text;
    case "bookmarkEnd":
    case "bookmarkStart":
    case "commentRangeEnd":
    case "commentRangeStart":
    case "commentReference":
    case "moveFromRangeEnd":
    case "moveFromRangeStart":
    case "moveToRangeEnd":
    case "moveToRangeStart":
      return "";
    default: {
      const unsupported = content;
      return panic(`Unsupported paragraph content in plain-text extraction: ${JSON.stringify(unsupported)}`);
    }
  }
};
function getParagraphText(paragraph) {
  return paragraph.content.map(getParagraphContentText).join("");
}
function isEmptyParagraph(paragraph) {
  return getParagraphText(paragraph).trim() === "" && !paragraph.content.some((c) => c.type === "run" && c.content.some((rc) => rc.type === "drawing" || rc.type === "shape"));
}
function isListItem(paragraph) {
  return paragraphNumberingReferenceId(mergeParagraphNumbering(paragraph.formatting?.numPrFromStyle, paragraph.formatting?.numPr)) !== undefined;
}
function getListLevel(paragraph) {
  const resolved = resolveParagraphNumbering(mergeParagraphNumbering(paragraph.formatting?.numPrFromStyle, paragraph.formatting?.numPr));
  return resolved.kind === "reference" ? resolved.ilvl : undefined;
}
function hasStyle(paragraph, styleId) {
  return paragraph.formatting?.styleId === styleId;
}
function getTemplateVariable(paragraph) {
  const text = getParagraphText(paragraph);
  const start = text.indexOf("{{");
  if (start === -1) {
    return null;
  }
  const end = text.indexOf("}}", start + 2);
  if (end === -1 || end === start + 2) {
    return null;
  }
  return text.slice(start + 2, end);
}
export {
  getListLevel,
  getParagraphText,
  getTemplateVariable,
  hasStyle,
  isEmptyParagraph,
  isListItem,
  parseParagraph,
  parseParagraphMarkPropertyChange,
  parseParagraphPropertyChanges
};
