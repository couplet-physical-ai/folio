// src/docx/serializer/paragraphSerializer.ts
import { panic, TaggedError } from "better-result";
import {
  escapeXmlAttribute,
  escapeXmlText,
  serializeOnOffElement
} from "@stll/docx-core";
import {
  finalizeParagraphFormatting,
  PARAGRAPH_MARK_CHANGE_KINDS
} from "@stll/docx-core/model";
import { SEQUENCE_CHILDREN } from "@stll/docx-core/schema";
import {
  modelParagraphFormattingEmission,
  serializeParagraphPropertySet
} from "../../internal/paragraphFormattingSerialization.js";
import { serializePreservedAttributes } from "../attributeRemainder.js";
import {
  CONTAINER_CHILDREN,
  TRACKED_RUN_WORDPROCESSING_CHILDREN
} from "../containerChildren.gen.js";
import { parseSimpleField as parseCapturedSimpleField } from "../fieldParser.js";
import { fieldStateAttributes } from "../fieldState.js";
import { serializeEmptyMarkProperties } from "../paragraphMarkPropertyPresence.js";
import {
  getParagraphPropertySource,
  paragraphFormattingWithAuthoredIndentation,
  paragraphPropertySourceMatchesAuthoredIndentation,
  paragraphPropertySourceMatchesEmission
} from "../paragraphPropertySource.js";
import {
  serializeParagraphMarkResolutionJoin,
  serializeParagraphPropertyChangeOwner,
  serializeResolutionJoins,
  serializeSplitResolutionPiece
} from "../reviewResolutionProvenance.js";
import { serializePreviousRunProperties } from "../runPropertyPresence.js";
import {
  DATE_UTC_ATTRIBUTE,
  DATE_UTC_NAMESPACE_URI
} from "../trackedChangeInfo.js";
import { toTransitionalNamespaceUri } from "../transitionalSpelling.js";
import {
  captureVerbatimXml,
  createCapturedXmlSanitizer
} from "../verbatimCapture.js";
import {
  cloneElement,
  getChildElements,
  getLocalName,
  NAMESPACES,
  OOXML_NAMESPACE_SCOPE,
  parseXml,
  WORDPROCESSINGML_NAMESPACE_URIS
} from "../xmlParser.js";
import { writeGroupTextBoxesBack } from "./groupTextBoxWriteBack.js";
import {
  serializeBookmarkMarker,
  serializeCommentRangeMarker,
  serializeMoveRangeMarker
} from "./markupRangeAttributes.js";
import { serializeRun, serializeShapeTextBody } from "./runSerializer.js";
import { serializeSdtWrapper } from "./sdtPropertiesSerializer.js";
import { serializeSectionProperties } from "./sectionPropertiesSerializer.js";
import { serializeTextFormatting } from "./textFormattingSerializer.js";
import { serializeTrackedChangeAttributes } from "./trackedChangeAttributes.js";
function serializeParagraphMarkChange(mark) {
  const attrs = serializeTrackedChangeAttributes(mark.info);
  const own = `<w:${mark.kind} ${attrs}${serializeParagraphMarkResolutionJoin(mark)}/>`;
  if (mark.deletion === undefined)
    return own;
  const deletion = `<w:${mark.deletion.kind ?? "del"} ${serializeTrackedChangeAttributes(mark.deletion.info)}/>`;
  return mark.kind === "moveTo" ? deletion + own : own + deletion;
}
var serializeParagraphMarkPropertyChange = ({
  info,
  previousFormatting
}) => {
  const { runProperties, runInWithNext } = previousFormatting ?? {};
  const previous = serializeTextFormatting(runProperties, runInWithNext === undefined ? [] : [["specVanish", serializeOnOffElement(runInWithNext, "specVanish")]]);
  return `<w:rPrChange ${serializeTrackedChangeAttributes(info)}${serializePreviousRunProperties(runProperties)}>${previous || "<w:rPr/>"}</w:rPrChange>`;
};
var RESERVED_PARAGRAPH_PROPERTY_CHILDREN = new Set(["pPrChange", "sectPr"]);
var RESERVED_PARAGRAPH_CAPTURE_CHILDREN = new Set([
  ...RESERVED_PARAGRAPH_PROPERTY_CHILDREN,
  ...PARAGRAPH_MARK_CHANGE_KINDS,
  "cellDel",
  "cellIns",
  "cellMerge",
  "rPrChange",
  "tblGridChange",
  "tblPrChange",
  "tcPrChange",
  "trPrChange"
]);
var PARAGRAPH_PROPERTY_ROOT_NAME = new Set(["pPr"]);
var WORDPROCESSINGML_NAMESPACE = new Set([NAMESPACES.w]);
var PARAGRAPH_APPEND_PREFIXES = new Map([
  ["w", NAMESPACES.w],
  ["r", NAMESPACES.r],
  ["w15", NAMESPACES.w15]
]);
var PARAGRAPH_PROPERTY_CHILD_ORDER = new Map(SEQUENCE_CHILDREN["paragraph-properties"].map((name, index) => [name, index]));
var PARAGRAPH_MARK_BASE_CHILDREN = new Set(CONTAINER_CHILDREN["run-properties"].filter((name) => !RESERVED_PARAGRAPH_CAPTURE_CHILDREN.has(name)));
var PARAGRAPH_NESTED_PROPERTY_CHILDREN = new Map([
  ["numPr", new Set(["ilvl", "numId", "numberingChange"])],
  ["pBdr", new Set(["top", "left", "bottom", "right", "between", "bar"])],
  ["tabs", new Set(["tab"])],
  ["rPr", PARAGRAPH_MARK_BASE_CHILDREN]
]);
var resolveNamespaceBinding = (scope, prefix) => {
  for (let current = scope;current; current = current.parent) {
    const value = current.bindings.get(prefix);
    if (value !== undefined) {
      return value;
    }
  }
  return;
};
var hasDescendantNamed = (element, namespaceUri, localName) => {
  const pending = [...getChildElements(element)];
  while (pending.length > 0) {
    const child = pending.pop();
    if (!child) {
      continue;
    }
    if (getLocalName(child.name) === localName && toTransitionalNamespaceUri(child.namespaceUri ?? "") === namespaceUri) {
      return true;
    }
    for (const descendant of getChildElements(child)) {
      pending.push(descendant);
    }
  }
  return false;
};
var hasInvalidParagraphPropertyRevision = (root) => {
  const pending = [...getChildElements(root)];
  while (pending.length > 0) {
    const element = pending.pop();
    if (!element) {
      continue;
    }
    if (toTransitionalNamespaceUri(element.namespaceUri ?? "") === NAMESPACES.w) {
      const localName = getLocalName(element.name);
      if (RESERVED_PARAGRAPH_CAPTURE_CHILDREN.has(localName)) {
        return true;
      }
    }
    for (const child of getChildElements(element)) {
      pending.push(child);
    }
  }
  return false;
};
var hasInvalidParagraphPropertyShape = (root) => {
  const pending = getChildElements(root).map((element) => ({
    element,
    parent: root
  }));
  if ((root.elements ?? []).some((child) => child.type === "text" && String(child.text ?? "").trim() !== "")) {
    return true;
  }
  while (pending.length > 0) {
    const entry = pending.pop();
    if (!entry) {
      continue;
    }
    const { element, parent } = entry;
    if ((element.elements ?? []).some((child) => child.type === "text" && String(child.text ?? "").trim() !== "")) {
      return true;
    }
    const isWordprocessingElement = toTransitionalNamespaceUri(element.namespaceUri ?? "") === NAMESPACES.w;
    if (isWordprocessingElement && parent !== root) {
      if (toTransitionalNamespaceUri(parent.namespaceUri ?? "") !== NAMESPACES.w) {
        return true;
      }
      const allowedChildren = PARAGRAPH_NESTED_PROPERTY_CHILDREN.get(getLocalName(parent.name));
      if (!allowedChildren?.has(getLocalName(element.name))) {
        return true;
      }
    }
    for (const child of getChildElements(element)) {
      pending.push({ element: child, parent: element });
    }
  }
  return false;
};
var sourceShadowsDateUtcPrefix = (sourceXml) => {
  const root = parseXml(sourceXml, OOXML_NAMESPACE_SCOPE).elements?.at(0);
  if (!root || root.type !== "element") {
    return true;
  }
  const pending = [root];
  while (pending.length > 0) {
    const element = pending.pop();
    if (!element) {
      continue;
    }
    const resolved = resolveNamespaceBinding(element.namespaceScope, "w16du");
    if (resolved !== undefined && resolved !== DATE_UTC_NAMESPACE_URI) {
      return true;
    }
    for (const child of getChildElements(element)) {
      pending.push(child);
    }
  }
  return false;
};
var hasInvalidParagraphMarkProperties = (root) => {
  for (const child of getChildElements(root)) {
    if (toTransitionalNamespaceUri(child.namespaceUri ?? "") !== NAMESPACES.w) {
      continue;
    }
    const localName = getLocalName(child.name);
    if (!PARAGRAPH_MARK_BASE_CHILDREN.has(localName)) {
      return true;
    }
  }
  return false;
};
var replayableParagraphPropertySourceXml = createCapturedXmlSanitizer({
  allowedLocalNames: PARAGRAPH_PROPERTY_ROOT_NAME,
  allowedNamespaceUris: WORDPROCESSINGML_NAMESPACE,
  inheritedNamespaceScope: OOXML_NAMESPACE_SCOPE,
  requiredNamespaceBindings: PARAGRAPH_APPEND_PREFIXES,
  validate: (root) => {
    let paragraphMarkProperties = null;
    const seenChildren = new Set;
    let previousChildOrder = -1;
    for (const child of getChildElements(root)) {
      const localName = getLocalName(child.name);
      const isWordprocessingChild = toTransitionalNamespaceUri(child.namespaceUri ?? "") === NAMESPACES.w;
      if (isWordprocessingChild) {
        if (RESERVED_PARAGRAPH_PROPERTY_CHILDREN.has(localName)) {
          return false;
        }
        const childOrder = PARAGRAPH_PROPERTY_CHILD_ORDER.get(localName);
        if (childOrder === undefined || seenChildren.has(localName) || childOrder < previousChildOrder) {
          return false;
        }
        seenChildren.add(localName);
        previousChildOrder = childOrder;
      }
      if (localName !== "rPr" || !isWordprocessingChild) {
        if (hasDescendantNamed(child, NAMESPACES.w, "rPr")) {
          return false;
        }
        continue;
      }
      if (paragraphMarkProperties !== null || toTransitionalNamespaceUri(resolveNamespaceBinding(child.namespaceScope, "w") ?? "") !== NAMESPACES.w) {
        return false;
      }
      paragraphMarkProperties = child;
    }
    return !(paragraphMarkProperties && hasInvalidParagraphMarkProperties(paragraphMarkProperties) || hasInvalidParagraphPropertyShape(root) || hasInvalidParagraphPropertyRevision(root));
  }
});
var verifiedParagraphPropertySource = (formatting, source) => {
  if (!source) {
    return null;
  }
  const replayableSource = replayableParagraphPropertySourceXml(source.xml);
  if (replayableSource === null) {
    return null;
  }
  return paragraphPropertySourceMatchesEmission(source, formatting) ? replayableSource : null;
};
var withTrailingParagraphPropertyChildren = (sourceXml, children) => {
  const written = children.join("");
  if (written.length === 0) {
    return sourceXml;
  }
  const selfClosing = /^<((?:[A-Za-z_][\w.-]*:)?pPr)\b([^>]*)\/>$/u.exec(sourceXml);
  if (selfClosing) {
    const [, name, attrs] = selfClosing;
    return `<${name}${attrs}>${written}</${name}>`;
  }
  const close = sourceXml.lastIndexOf("</");
  return close === -1 ? sourceXml : `${sourceXml.slice(0, close)}${written}${sourceXml.slice(close)}`;
};
var withParagraphMarkChange = (sourceXml, { prefix, suffix }) => {
  const root = parseXml(sourceXml, OOXML_NAMESPACE_SCOPE).elements?.at(0);
  if (!root || root.type !== "element") {
    panic("A validated paragraph-property capture could not be parsed for composition");
  }
  const elementsOf = (xml) => xml === "" ? [] : parseXml(xml, OOXML_NAMESPACE_SCOPE).elements ?? [];
  const start = elementsOf(prefix);
  const end = elementsOf(suffix);
  const elements = [...root.elements ?? []];
  const paragraphMarkIndex = elements.findIndex((child) => child.type === "element" && getLocalName(child.name) === "rPr" && toTransitionalNamespaceUri(child.namespaceUri ?? "") === NAMESPACES.w);
  if (paragraphMarkIndex === -1) {
    elements.push(cloneElement(root, {
      name: "w:rPr",
      attributes: {},
      elements: [...start, ...end]
    }));
  } else {
    const paragraphMarkProperties = elements[paragraphMarkIndex];
    if (!paragraphMarkProperties || paragraphMarkProperties.type !== "element") {
      panic("A validated paragraph-mark property node disappeared during composition");
    }
    elements[paragraphMarkIndex] = cloneElement(paragraphMarkProperties, {
      elements: [...start, ...paragraphMarkProperties.elements ?? [], ...end]
    });
  }
  return captureVerbatimXml(cloneElement(root, { elements }));
};
var serializeParagraphFormattingWithOptions = (formatting, {
  propertyChanges,
  paragraphMarkChange,
  markPropertyChange,
  propertySource,
  sourceParagraph,
  sectionProperties
} = {}) => {
  const modeledFormatting = modelParagraphFormattingEmission(formatting);
  const serializablePropertyChangeCount = propertyChanges?.length ?? 0;
  if (serializablePropertyChangeCount > 1) {
    panic("A paragraph cannot serialize more than one w:pPrChange", {
      count: serializablePropertyChangeCount
    });
  }
  const paragraphMarkXml = paragraphMarkChange ? serializeParagraphMarkChange(paragraphMarkChange) : "";
  const markPropertyChangeXml = markPropertyChange ? serializeParagraphMarkPropertyChange(markPropertyChange) : "";
  const sectionPropertiesXml = serializeSectionProperties(sectionProperties);
  const propertyChangesXml = (propertyChanges ?? []).map((change) => serializeParagraphPropertyChange(change));
  const composedChildrenUseDateUtc = [
    paragraphMarkXml,
    markPropertyChangeXml,
    sectionPropertiesXml,
    ...propertyChangesXml
  ].some((xml) => xml.includes(`${DATE_UTC_ATTRIBUTE}=`));
  const verifiedSource = sourceParagraph && !paragraphPropertySourceMatchesAuthoredIndentation(sourceParagraph) ? null : verifiedParagraphPropertySource(modeledFormatting, propertySource);
  if (verifiedSource !== null && (!composedChildrenUseDateUtc || !sourceShadowsDateUtcPrefix(verifiedSource))) {
    const sourceWithMark = paragraphMarkXml || markPropertyChangeXml ? withParagraphMarkChange(verifiedSource, {
      prefix: paragraphMarkXml,
      suffix: markPropertyChangeXml
    }) : verifiedSource;
    return withTrailingParagraphPropertyChildren(sourceWithMark, [
      sectionPropertiesXml,
      ...propertyChangesXml
    ]);
  }
  return serializeParagraphPropertySet({
    formatting: sourceParagraph ? paragraphFormattingWithAuthoredIndentation(sourceParagraph) : formatting,
    markPropertiesPrefixXml: paragraphMarkXml,
    markPropertiesSuffixXml: markPropertyChangeXml,
    sectionPropertiesXml,
    propertyChangesXml
  });
};
function serializeParagraphFormatting(formatting, propertyChanges, paragraphMarkChange, markPropertyChange) {
  return serializeParagraphFormattingWithOptions(formatting, {
    propertyChanges,
    paragraphMarkChange,
    markPropertyChange
  });
}
function extractPPrInner(pPrXml) {
  if (!pPrXml.startsWith("<w:pPr>") || !pPrXml.endsWith("</w:pPr>")) {
    return "";
  }
  return pPrXml.slice("<w:pPr>".length, -"</w:pPr>".length);
}
function serializeParagraphPropertyChange(change) {
  const previousPPrXml = serializeParagraphFormatting(change.previousFormatting) || "<w:pPr/>";
  const previousPPrInner = extractPPrInner(previousPPrXml);
  const normalizedPreviousPPr = previousPPrInner.length > 0 ? `<w:pPr>${previousPPrInner}</w:pPr>` : "<w:pPr/>";
  return `<w:pPrChange ${serializeTrackedChangeAttributes(change.info)}${serializeParagraphPropertyChangeOwner(change)}>${normalizedPreviousPPr}</w:pPrChange>`;
}
function hyperlinkAttributes(hyperlink) {
  const attrs = [];
  if (hyperlink.rId) {
    attrs.push(`r:id="${escapeXmlAttribute(hyperlink.rId)}"`);
  }
  if (hyperlink.anchor) {
    attrs.push(`w:anchor="${escapeXmlAttribute(hyperlink.anchor)}"`);
  }
  if (hyperlink.tooltip) {
    attrs.push(`w:tooltip="${escapeXmlAttribute(hyperlink.tooltip)}"`);
  }
  if (hyperlink.target) {
    attrs.push(`w:tgtFrame="${escapeXmlAttribute(hyperlink.target)}"`);
  }
  if (hyperlink.history === true) {
    attrs.push('w:history="1"');
  } else if (hyperlink.history === false) {
    attrs.push('w:history="0"');
  }
  if (hyperlink.docLocation) {
    attrs.push(`w:docLocation="${escapeXmlAttribute(hyperlink.docLocation)}"`);
  }
  return attrs.length > 0 ? ` ${attrs.join(" ")}` : "";
}
function serializeHyperlinkChild(child, spelling) {
  switch (child.type) {
    case "run":
      return serializeInlineRun(child, spelling);
    case "bookmarkStart":
      return serializeBookmarkMarker(child);
    case "bookmarkEnd":
      return serializeBookmarkMarker(child);
    case "commentRangeStart":
    case "commentRangeEnd":
      return serializeParagraphContent(child, spelling);
    case "commentReference":
      return commentReferenceRun(child.id);
    case "moveFromRangeStart":
    case "moveFromRangeEnd":
    case "moveToRangeStart":
    case "moveToRangeEnd":
      return serializeMoveRangeMarker(child);
    case "inlineWrapper":
      return serializeParagraphContent(child, spelling);
    case "preservedInline":
      return child.xml;
    case "complexField": {
      const xml = serializeComplexField(child);
      return spelling === "deletedText" ? rewriteRunTextAsDeleted(xml) : xml;
    }
    default: {
      const unwritten = child;
      return unwritten;
    }
  }
}
function serializeHyperlink(hyperlink, spelling = "text") {
  const childrenXml = hyperlink.children.map((child) => serializeHyperlinkChild(child, spelling)).join("");
  return `<w:hyperlink${hyperlinkAttributes(hyperlink)}>${childrenXml}</w:hyperlink>`;
}
function serializeSimpleField(field) {
  const attrs = [
    `w:instr="${escapeXmlAttribute(field.instruction)}"`,
    ...fieldStateAttributes(field)
  ];
  const contentXml = field.content.map((item) => serializeParagraphContent(item)).join("");
  return `<w:fldSimple ${attrs.join(" ")}>${contentXml}</w:fldSimple>`;
}
var replayableFormFieldDataXml = createCapturedXmlSanitizer({
  allowedLocalNames: new Set(["ffData"]),
  allowedNamespaceUris: WORDPROCESSINGML_NAMESPACE,
  inheritedNamespaceScope: OOXML_NAMESPACE_SCOPE
});
function serializeComplexField(field) {
  const parts = [];
  const structuralFormatting = field.formatting ?? (field.fieldResultIsFallback ? undefined : field.fieldResult[0]?.formatting);
  const rPrXml = structuralFormatting ? serializeTextFormatting(structuralFormatting) : "";
  const beginAttrs = [
    'w:fldCharType="begin"',
    ...fieldStateAttributes(field)
  ];
  const formFieldDataXml = replayableFormFieldDataXml(field.formFieldDataXml);
  const begin = formFieldDataXml ? `<w:fldChar ${beginAttrs.join(" ")}>${formFieldDataXml}</w:fldChar>` : `<w:fldChar ${beginAttrs.join(" ")}/>`;
  parts.push(`<w:r>${rPrXml}${begin}</w:r>`);
  if (field.fieldCode.length > 0) {
    parts.push(...field.fieldCode.map((run) => serializeRun(run)));
  } else if (field.instruction.length > 0) {
    const needsPreserve = field.instruction.startsWith(" ") || field.instruction.endsWith(" ") || field.instruction.includes("  ");
    const spaceAttr = needsPreserve ? ' xml:space="preserve"' : "";
    parts.push(`<w:r>${rPrXml}<w:instrText${spaceAttr}>${escapeXmlText(field.instruction)}</w:instrText></w:r>`);
  }
  parts.push(`<w:r>${rPrXml}<w:fldChar w:fldCharType="separate"/></w:r>`);
  if (!field.fieldResultIsFallback || !formFieldDataXml) {
    parts.push(...field.fieldResult.map((run) => serializeRun(run)));
  }
  parts.push(`<w:r>${rPrXml}<w:fldChar w:fldCharType="end"/></w:r>`);
  return parts.join("");
}
var UnrepresentableTrackedCaptureErrorBase = TaggedError("UnrepresentableTrackedCaptureError");

class UnrepresentableTrackedCaptureError extends UnrepresentableTrackedCaptureErrorBase {
}
var isPlainRunCapture = (xml) => /^<w:r[\s>]/u.test(xml) && !/<w:(?:drawing|pict|object)\b|<mc:AlternateContent\b/u.test(xml);
function serializeTrackedPreservedInline(item, spelling) {
  switch (spelling) {
    case "text":
      return isPlainRunCapture(item.xml) ? rewriteRunTextAsText(item.xml) : item.xml;
    case "deletedText":
      break;
    default: {
      const unwritten = spelling;
      return unwritten;
    }
  }
  if (!/<w:(?:t|instrText)[\s>]/u.test(item.xml)) {
    return item.xml;
  }
  if (isPlainRunCapture(item.xml)) {
    return rewriteRunTextAsDeleted(item.xml);
  }
  if (item.foldedListNumber) {
    throw new UnrepresentableTrackedCaptureError({
      message: "A folded list-number field holds markup that cannot be written as deleted content."
    });
  }
  return item.xml;
}
var UnrepresentableTrackedFieldChildErrorBase = TaggedError("UnrepresentableTrackedFieldChildError");

class UnrepresentableTrackedFieldChildError extends UnrepresentableTrackedFieldChildErrorBase {
}
var TRACKED_FIELD_CAPTURE_NAMES = new Set(TRACKED_RUN_WORDPROCESSING_CHILDREN);
var CAPTURED_SIMPLE_FIELD_CHILDREN = new Set([
  "r",
  "fldData"
]);
var replayableFieldDataXml = createCapturedXmlSanitizer({
  allowedLocalNames: new Set(["fldData"]),
  allowedNamespaceUris: WORDPROCESSINGML_NAMESPACE_URIS,
  inheritedNamespaceScope: OOXML_NAMESPACE_SCOPE
});
var trackedSimpleFieldContent = (field) => {
  const formatting = field.content.find((item) => item.type === "run")?.formatting;
  const structuralRun = (content) => ({
    type: "run",
    content,
    ...formatting && { formatting }
  });
  let fieldDataXml = null;
  const result = [];
  for (const item of field.content) {
    if (item.type !== "preservedInline") {
      result.push(item);
      continue;
    }
    const captured = parseXml(item.xml, OOXML_NAMESPACE_SCOPE);
    const root = captured.elements?.at(0);
    if (captured.elements?.length !== 1 || !root || !WORDPROCESSINGML_NAMESPACE_URIS.has(root.namespaceUri ?? "")) {
      throw new UnrepresentableTrackedFieldChildError({
        message: "A tracked field capture has no representable revision-level home."
      });
    }
    const name = getLocalName(root.name);
    if (name === "fldData") {
      const data = replayableFieldDataXml(item.xml);
      if (!data || fieldDataXml !== null) {
        throw new UnrepresentableTrackedFieldChildError({
          message: "A tracked field requires at most one valid fldData child."
        });
      }
      fieldDataXml = data;
      continue;
    }
    if (!TRACKED_FIELD_CAPTURE_NAMES.has(name)) {
      throw new UnrepresentableTrackedFieldChildError({
        message: `A tracked field capture cannot lower ${name} into a revision wrapper.`
      });
    }
    result.push(item);
  }
  const begin = fieldDataXml ? structuralRun([
    {
      type: "preservedXml",
      text: "",
      xml: `<w:fldChar w:fldCharType="begin"${fieldStateAttributes(field).map((attr) => ` ${attr}`).join("")}>${fieldDataXml}</w:fldChar>`
    }
  ]) : structuralRun([
    {
      type: "fieldChar",
      charType: "begin",
      ...field.fldLock !== undefined && { fldLock: field.fldLock },
      ...field.dirty !== undefined && { dirty: field.dirty }
    }
  ]);
  return [
    begin,
    ...field.instruction.length ? [structuralRun([{ type: "instrText", text: field.instruction }])] : [],
    structuralRun([{ type: "fieldChar", charType: "separate" }]),
    ...result,
    structuralRun([{ type: "fieldChar", charType: "end" }])
  ];
};
var trackedCapturedSimpleField = (item) => {
  const captured = parseXml(item.xml, OOXML_NAMESPACE_SCOPE);
  const root = captured.elements?.at(0);
  if (captured.elements?.length !== 1 || !root || !WORDPROCESSINGML_NAMESPACE_URIS.has(root.namespaceUri ?? "") || getLocalName(root.name) !== "fldSimple") {
    return null;
  }
  const children = getChildElements(root);
  const unsupported = children.find((child) => !WORDPROCESSINGML_NAMESPACE_URIS.has(child.namespaceUri ?? "") || !CAPTURED_SIMPLE_FIELD_CHILDREN.has(getLocalName(child.name)));
  if (unsupported) {
    throw new UnrepresentableTrackedFieldChildError({
      message: `A captured tracked field cannot lower ${getLocalName(unsupported.name)} into a revision wrapper.`
    });
  }
  const field = parseCapturedSimpleField(root, null, null);
  const fieldData = children.find((child) => getLocalName(child.name) === "fldData");
  if (fieldData) {
    field.content.unshift({
      type: "preservedInline",
      xml: captureVerbatimXml(fieldData),
      text: ""
    });
  }
  return field;
};
function serializeInlineSdt(sdt, spelling = "text") {
  const props = sdt.properties;
  const contentXml = sdt.content.map((item) => {
    switch (item.type) {
      case "run":
        return serializeInlineRun(item, spelling);
      case "hyperlink":
        return serializeHyperlink(item, spelling);
      case "simpleField":
        return serializeSimpleField(item);
      case "complexField":
        return serializeComplexField(item);
      case "inlineSdt":
        return serializeInlineSdt(item, spelling);
      case "inlineWrapper":
        return serializeParagraphContent(item, spelling);
      case "bookmarkStart":
        return serializeBookmarkMarker(item);
      case "bookmarkEnd":
        return serializeBookmarkMarker(item);
      case "commentRangeStart":
      case "commentRangeEnd":
        return serializeParagraphContent(item, spelling);
      case "commentReference":
        return commentReferenceRun(item.id);
      case "moveFromRangeStart":
      case "moveFromRangeEnd":
      case "moveToRangeStart":
      case "moveToRangeEnd":
        return serializeMoveRangeMarker(item);
      case "insertion":
      case "deletion":
      case "moveFrom":
      case "moveTo":
        return serializeTrackedChange(item);
      case "mathEquation":
        return item.ommlXml || "";
      case "preservedInline":
        return item.xml;
      default: {
        const _exhaustive = item;
        return _exhaustive;
      }
    }
  }).join("");
  return serializeSdtWrapper(props, contentXml);
}
function rewriteRunTextAsDeleted(xml) {
  return xml.replace(/<w:t\b/gu, "<w:delText").replace(/<\/w:t>/gu, "</w:delText>").replace(/<w:instrText\b/gu, "<w:delInstrText").replace(/<\/w:instrText>/gu, "</w:delInstrText>");
}
function rewriteRunTextAsText(xml) {
  return xml.replace(/<w:delText\b/gu, "<w:t").replace(/<\/w:delText>/gu, "</w:t>").replace(/<w:delInstrText\b/gu, "<w:instrText").replace(/<\/w:delInstrText>/gu, "</w:instrText>");
}
var TRACKED_CHANGE_ELEMENT = {
  insertion: "ins",
  deletion: "del",
  moveFrom: "moveFrom",
  moveTo: "moveTo"
};
var TRACKED_CHANGE_TEXT_SPELLING = {
  ins: "text",
  del: "deletedText",
  moveFrom: "text",
  moveTo: "text"
};
function serializeDeletedRun(run) {
  const xml = serializeRun(run);
  const hasDrawingContent = run.content.some((c) => c.type === "drawing" || c.type === "shape");
  if (!hasDrawingContent) {
    return rewriteRunTextAsDeleted(xml);
  }
  const hasTextualContent = run.content.some((c) => c.type !== "drawing" && c.type !== "shape");
  if (!hasTextualContent) {
    return xml;
  }
  return run.content.map((content) => {
    const contentXml = serializeRun({ ...run, content: [content] });
    if (content.type === "drawing" || content.type === "shape") {
      return contentXml;
    }
    return rewriteRunTextAsDeleted(contentXml);
  }).join("");
}
function serializeInlineRun(run, spelling) {
  return spelling === "deletedText" ? serializeDeletedRun(run) : serializeRun(run);
}
function serializeTrackedChange(change) {
  return emitTrackedInlineSegments(trackedChangeSegments(change));
}
var emitTrackedInlineSegments = (segments) => segments.map((segment) => {
  switch (segment.type) {
    case "plain":
      return segment.xml;
    case "hyperlink":
      return `<w:hyperlink${hyperlinkAttributes(segment.hyperlink)}>${segment.xml}</w:hyperlink>`;
    default: {
      const unwritten = segment;
      return unwritten;
    }
  }
}).join("");
var wrapTrackedInlineSegments = (segments, wrap) => {
  if (segments.length === 0)
    return [{ type: "plain", xml: wrap("") }];
  const result = [];
  const pending = [];
  const flush = () => {
    if (pending.length === 0)
      return;
    result.push({ type: "plain", xml: wrap(pending.join("")) });
    pending.length = 0;
  };
  for (const segment of segments) {
    switch (segment.type) {
      case "plain":
        pending.push(segment.xml);
        break;
      case "hyperlink":
        flush();
        result.push({
          type: "hyperlink",
          hyperlink: segment.hyperlink,
          xml: wrap(segment.xml)
        });
        break;
      default: {
        const unwritten = segment;
        return unwritten;
      }
    }
  }
  flush();
  return result;
};
var trackedChangeSegments = (change) => {
  const tag = TRACKED_CHANGE_ELEMENT[change.type];
  const spelling = TRACKED_CHANGE_TEXT_SPELLING[tag];
  const segments = walkTrackedInlineContent(change.content, spelling);
  const info = serializeTrackedChangeAttributes(change.info);
  const joins = change.resolutionJoins;
  const pieces = wrappedPieceCount(segments);
  if (pieces > 1 || segments.some((part) => part.type === "hyperlink")) {
    let piece = 0;
    return wrapTrackedInlineSegments(segments, (xml) => {
      const split = serializeSplitResolutionPiece(piece === 0 && joins !== undefined ? { piece, pieces, joins } : { piece, pieces });
      piece += 1;
      return `<w:${tag} ${info}${split}>${xml}</w:${tag}>`;
    });
  }
  const attrs = info + serializeResolutionJoins(joins);
  return wrapTrackedInlineSegments(segments, (xml) => `<w:${tag} ${attrs}>${xml}</w:${tag}>`);
};
var wrappedPieceCount = (segments) => {
  if (segments.length === 0)
    return 1;
  let count = 0;
  let plain = false;
  for (const segment of segments) {
    if (segment.type === "plain") {
      if (!plain)
        count += 1;
      plain = true;
    } else {
      count += 1;
      plain = false;
    }
  }
  return count;
};
var UnrepresentableNestedHyperlinkErrorBase = TaggedError("UnrepresentableNestedHyperlinkError");

class UnrepresentableNestedHyperlinkError extends UnrepresentableNestedHyperlinkErrorBase {
}
var walkTrackedInlineContent = (content, spelling) => {
  const segments = [];
  for (const item of content) {
    switch (item.type) {
      case "hyperlink": {
        const children = walkTrackedInlineContent(item.children, spelling);
        if (children.some((child) => child.type === "hyperlink")) {
          throw new UnrepresentableNestedHyperlinkError({
            message: "A tracked hyperlink cannot contain another hyperlink."
          });
        }
        segments.push({
          type: "hyperlink",
          hyperlink: item,
          xml: emitTrackedInlineSegments(children)
        });
        break;
      }
      case "simpleField":
        segments.push(...walkTrackedInlineContent(trackedSimpleFieldContent(item), spelling));
        break;
      case "insertion":
      case "deletion":
      case "moveFrom":
      case "moveTo":
        segments.push(...trackedChangeSegments(item));
        break;
      case "inlineWrapper": {
        const inner = walkTrackedInlineContent(item.content, spelling);
        const pieces = wrappedPieceCount(inner);
        let piece = 0;
        segments.push(...wrapTrackedInlineSegments(inner, (xml) => {
          const markup = serializeInlineWrapperMarkup(item, xml);
          if (pieces === 1 && inner.every((part) => part.type === "plain"))
            return markup;
          const split = serializeSplitResolutionPiece({ piece, pieces });
          piece += 1;
          return markup.replace(/^<([^\s>/]+)/u, `<$1${split}`);
        }));
        break;
      }
      case "inlineSdt": {
        segments.push({
          type: "plain",
          xml: serializeSdtWrapper(item.properties, emitTrackedInlineSegments(walkTrackedInlineContent(item.content, spelling)))
        });
        break;
      }
      case "complexField": {
        const xml = serializeComplexField(item);
        segments.push({
          type: "plain",
          xml: spelling === "deletedText" ? rewriteRunTextAsDeleted(xml) : xml
        });
        break;
      }
      case "preservedInline": {
        const field = trackedCapturedSimpleField(item);
        if (field) {
          segments.push(...walkTrackedInlineContent(trackedSimpleFieldContent(field), spelling));
          break;
        }
        const pending = getChildElements(parseXml(item.xml, OOXML_NAMESPACE_SCOPE));
        while (pending.length > 0) {
          const captured = pending.pop();
          if (!captured)
            continue;
          const wordprocessing = WORDPROCESSINGML_NAMESPACE_URIS.has(captured.namespaceUri ?? "");
          const name = getLocalName(captured.name);
          if (wordprocessing && (name === "p" || name === "sdt"))
            continue;
          if (wordprocessing && name === "hyperlink") {
            throw new UnrepresentableTrackedCaptureError({
              message: "A tracked capture containing a hyperlink requires typed content for lifting."
            });
          }
          pending.push(...getChildElements(captured));
        }
        segments.push({
          type: "plain",
          xml: serializeTrackedPreservedInline(item, spelling)
        });
        break;
      }
      case "run":
      case "mathEquation":
      case "bookmarkStart":
      case "bookmarkEnd":
      case "moveFromRangeStart":
      case "moveFromRangeEnd":
      case "moveToRangeStart":
      case "moveToRangeEnd":
      case "commentRangeStart":
      case "commentRangeEnd":
      case "commentReference":
        segments.push({
          type: "plain",
          xml: serializeParagraphContent(item, spelling)
        });
        break;
      default: {
        const unwritten = item;
        return unwritten;
      }
    }
  }
  return segments;
};
var TAGGED_WRAPPER_PROPERTIES = {
  smartTag: "smartTagPr",
  customXml: "customXmlPr"
};
var taggedWrapperPropertiesSanitizer = (propertiesName) => createCapturedXmlSanitizer({
  allowedLocalNames: new Set([propertiesName]),
  allowedNamespaceUris: WORDPROCESSINGML_NAMESPACE,
  inheritedNamespaceScope: OOXML_NAMESPACE_SCOPE
});
var TAGGED_WRAPPER_PROPERTIES_SANITIZERS = {
  smartTag: taggedWrapperPropertiesSanitizer(TAGGED_WRAPPER_PROPERTIES.smartTag),
  customXml: taggedWrapperPropertiesSanitizer(TAGGED_WRAPPER_PROPERTIES.customXml)
};
function serializeTaggedWrapper(kind, wrapper, inner) {
  const uri = wrapper.uri === undefined ? "" : ` w:uri="${escapeXmlAttribute(wrapper.uri)}"`;
  const properties = TAGGED_WRAPPER_PROPERTIES_SANITIZERS[kind](wrapper.propertiesXml) ?? "";
  return `<w:${kind}${uri} w:element="${escapeXmlAttribute(wrapper.element)}">` + `${properties}${inner}</w:${kind}>`;
}
function commentReferenceRun(id) {
  return `<w:r><w:rPr><w:rStyle w:val="CommentReference"/></w:rPr><w:commentReference w:id="${id}"/></w:r>`;
}
function serializeInlineWrapperMarkup(content, inner) {
  switch (content.kind) {
    case "bidi": {
      const tag = content.control === "override" ? "bdo" : "dir";
      const value = content.direction === undefined ? "" : ` w:val="${escapeXmlAttribute(content.direction)}"`;
      return `<w:${tag}${value}>${inner}</w:${tag}>`;
    }
    case "smartTag":
      return serializeTaggedWrapper("smartTag", content, inner);
    case "customXml":
      return serializeTaggedWrapper("customXml", content, inner);
    default: {
      const unwritten = content;
      return unwritten;
    }
  }
}
function serializeParagraphContent(content, spelling = "text") {
  switch (content.type) {
    case "run":
      return serializeInlineRun(content, spelling);
    case "hyperlink":
      return serializeHyperlink(content, spelling);
    case "bookmarkStart":
    case "bookmarkEnd":
      return serializeBookmarkMarker(content);
    case "simpleField":
      return serializeSimpleField(content);
    case "complexField":
      return serializeComplexField(content);
    case "inlineSdt":
      return serializeInlineSdt(content, spelling);
    case "commentRangeStart":
    case "commentRangeEnd":
      return serializeCommentRangeMarker(content);
    case "commentReference":
      return commentReferenceRun(content.id);
    case "insertion":
    case "deletion":
    case "moveFrom":
    case "moveTo":
      return serializeTrackedChange(content);
    case "moveFromRangeStart":
    case "moveFromRangeEnd":
    case "moveToRangeStart":
    case "moveToRangeEnd":
      return serializeMoveRangeMarker(content);
    case "inlineWrapper": {
      const inner = content.content.map((child) => serializeParagraphContent(child, spelling)).join("");
      return serializeInlineWrapperMarkup(content, inner);
    }
    case "mathEquation":
      return content.ommlXml || "";
    case "preservedInline":
      return content.xml;
    default:
      return "";
  }
}
function serializeParagraph(paragraph) {
  const parts = [];
  const attrs = [];
  if (paragraph.paraId) {
    attrs.push(`w14:paraId="${escapeXmlAttribute(paragraph.paraId)}"`);
  }
  if (paragraph.textId) {
    attrs.push(`w14:textId="${escapeXmlAttribute(paragraph.textId)}"`);
  }
  if (paragraph.reviewCarrier) {
    attrs.push(`folio:reviewCarrier="${paragraph.reviewCarrier}"`);
  }
  const emptyMarkProperties = serializeEmptyMarkProperties(paragraph);
  if (emptyMarkProperties !== undefined)
    attrs.push(emptyMarkProperties);
  const written = serializePreservedAttributes(attrs, paragraph.preservedAttributes);
  const attrsStr = written.length > 0 ? ` ${written.join(" ")}` : "";
  parts.push(serializeParagraphFormattingWithOptions(paragraph.formatting, {
    propertyChanges: paragraph.propertyChanges,
    paragraphMarkChange: paragraph.pPrMark,
    markPropertyChange: paragraph.markPropertyChange,
    propertySource: getParagraphPropertySource(paragraph),
    sourceParagraph: paragraph,
    sectionProperties: paragraph.sectionProperties
  }));
  let pendingRenderedPageBreak = paragraph.renderedPageBreakBefore === true;
  for (const content of writeGroupTextBoxesBack(paragraph, serializeShapeTextBody)) {
    let contentXml = serializeParagraphContent(content);
    if (contentXml) {
      if (pendingRenderedPageBreak) {
        const next = injectRenderedPageBreakIntoFirstRun(contentXml);
        if (next) {
          contentXml = next;
          pendingRenderedPageBreak = false;
        }
      }
      parts.push(contentXml);
    }
  }
  return `<w:p${attrsStr}>${parts.join("")}</w:p>`;
}
function injectRenderedPageBreakIntoFirstRun(xml) {
  const runOpeningTag = /<w:r(?=[\s>/])[^>]*>/u;
  const openingTag = runOpeningTag.exec(xml);
  if (!openingTag) {
    return null;
  }
  const runEnd = xml.indexOf("</w:r>", openingTag.index + openingTag[0].length);
  if (runEnd !== -1 && xml.slice(openingTag.index + openingTag[0].length, runEnd).includes("<w:lastRenderedPageBreak/>")) {
    return xml;
  }
  const contentStart = openingTag.index + openingTag[0].length;
  let insertionOffset = contentStart;
  if (xml.startsWith("<w:rPr", contentStart)) {
    const propertyTag = /<\/?w:rPr(?=[\s>/])[^>]*>/gu;
    propertyTag.lastIndex = contentStart;
    let depth = 0;
    for (const match of xml.matchAll(propertyTag)) {
      if (match.index !== contentStart && depth === 0) {
        break;
      }
      if (match[0].startsWith("</")) {
        depth--;
      } else if (!match[0].endsWith("/>")) {
        depth++;
      }
      if (depth === 0) {
        insertionOffset = match.index + match[0].length;
        break;
      }
    }
  }
  return `${xml.slice(0, insertionOffset)}<w:lastRenderedPageBreak/>${xml.slice(insertionOffset)}`;
}
function serializeParagraphs(paragraphs) {
  return paragraphs.map(serializeParagraph).join("");
}
function hasParagraphContent(paragraph) {
  return paragraph.content.length > 0;
}
function hasParagraphFormatting(paragraph) {
  return paragraph.formatting !== undefined && Object.keys(paragraph.formatting).length > 0;
}
function createEmptyParagraph(formatting) {
  const finalizedFormatting = finalizeParagraphFormatting(formatting);
  return {
    type: "paragraph",
    ...finalizedFormatting !== undefined ? { formatting: finalizedFormatting } : {},
    content: []
  };
}
function createTextParagraph(text, paragraphFormatting, textFormatting) {
  const finalizedFormatting = finalizeParagraphFormatting(paragraphFormatting);
  return {
    type: "paragraph",
    ...finalizedFormatting !== undefined ? { formatting: finalizedFormatting } : {},
    content: [
      {
        type: "run",
        ...textFormatting !== undefined ? { formatting: textFormatting } : {},
        content: [{ type: "text", text }]
      }
    ]
  };
}
export {
  commentReferenceRun,
  createEmptyParagraph,
  createTextParagraph,
  hasParagraphContent,
  hasParagraphFormatting,
  serializeParagraph,
  serializeParagraphFormatting,
  serializeParagraphs
};
