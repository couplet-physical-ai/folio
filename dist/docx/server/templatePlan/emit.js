// src/docx/server/templatePlan/emit.ts
import { panic, Result } from "better-result";
import { resolveNamespaceUri } from "@stll/docx-core/xml/namespaces";
import { EMPTY_RELS_XML, relationshipAppender } from "../../partRelationships.js";
import { RELATIONSHIP_TYPES } from "../../relsParser.js";
import { captureVerbatimXml } from "../../verbatimCapture.js";
import {
  cloneElement,
  getLocalName,
  OFFICE_RELATIONSHIP_NAMESPACE_URIS,
  WORDPROCESSINGML_NAMESPACE_URIS
} from "../../xmlParser.js";
import {
  bookmarkEndXml,
  bookmarkStartXml,
  complexFieldXml,
  wrapParagraphContentInBookmark
} from "./builders.js";
import { EMBEDDED_RELATIONSHIP_TYPES } from "./embeddedParts.js";
import { runPropertiesXml } from "./emphasis.js";
import {
  paragraphPieces
} from "./plan.js";
import {
  DELETED_PARAGRAPH_MARK,
  deletedRowMarkOf,
  insertedRowMarkOf,
  keptDeletedRowOf,
  rowTextOf
} from "./revisions.js";
import {
  isFormField
} from "./story.js";
import { TemplatePlanError } from "./types.js";
import {
  elementChildren,
  escapeXmlAttribute,
  escapeXmlText,
  MATH_NAMESPACE,
  wAttr,
  wChild,
  wChildren,
  wName
} from "./xml.js";
var createRelationshipsEditor = (path, existing) => {
  const writer = relationshipAppender(existing ?? EMPTY_RELS_XML);
  if (!writer)
    return null;
  const added = new Map;
  const entries = [];
  return {
    path,
    add: ({ type, target, external }) => {
      const key = `${type}\x00${target}\x00${external ? "1" : "0"}`;
      const reused = added.get(key);
      if (reused !== undefined) {
        return reused;
      }
      const id = writer.nextId();
      added.set(key, id);
      entries.push({
        id,
        type,
        target,
        ...external ? { targetMode: "External" } : {}
      });
      return id;
    },
    xml: () => entries.length === 0 ? null : writer.withEntries(entries)
  };
};
var styleNamed = ({ styles }, type, name) => [...styles.values()].find((style) => style.type === type && style.name?.toLowerCase() === name)?.styleId ?? null;
var templateCharacterStyles = (template) => ({
  hyperlink: styleNamed(template, "character", "hyperlink"),
  footnoteReference: styleNamed(template, "character", "footnote reference"),
  endnoteReference: styleNamed(template, "character", "endnote reference"),
  footnoteText: styleNamed(template, "paragraph", "footnote text"),
  endnoteText: styleNamed(template, "paragraph", "endnote text"),
  commentReference: styleNamed(template, "character", "annotation reference")
});
var linkAddress = (link, relationships) => {
  if (link === null) {
    return null;
  }
  switch (link.kind) {
    case "url":
      return { url: link.url, anchor: link.anchor };
    case "relationship": {
      const relationship = relationships.get(link.relationshipId);
      return relationship === undefined || relationship.type !== RELATIONSHIP_TYPES.hyperlink || relationship.targetMode !== "External" ? null : { url: relationship.target, anchor: link.anchor };
    }
    case "anchor":
      return null;
    default:
      return link;
  }
};
var linkAddressKey = (address) => address === null ? "" : `${address.url}${address.anchor === null ? "" : `#${address.anchor}`}`;
var linkTargetOf = ({ link, origin }, context) => {
  if (link?.kind === "anchor") {
    const anchor = origin === "document" ? context.linkAnchor?.(link.anchor) ?? null : null;
    return anchor === null ? null : { relationshipId: null, anchor };
  }
  const address = linkAddress(link, context.sourceRelationships[origin]);
  return address === null ? null : {
    relationshipId: context.relationships.add({
      type: RELATIONSHIP_TYPES.hyperlink,
      target: address.url,
      external: true
    }),
    anchor: address.anchor
  };
};
var sameLink = (left, right) => {
  if (left === null || right === null) {
    return left === right;
  }
  if (left.kind === "relationship" && right.kind === "relationship") {
    return left.relationshipId === right.relationshipId && left.anchor === right.anchor;
  }
  if (left.kind === "url" && right.kind === "url") {
    return left.url === right.url && left.anchor === right.anchor;
  }
  return left.kind === "anchor" && right.kind === "anchor" && left.anchor === right.anchor;
};
var MARKUP_COMPATIBILITY_PREFIX_LISTS = new Set([
  "Requires",
  "Ignorable",
  "ProcessContent",
  "MustUnderstand",
  "PreserveElements",
  "PreserveAttributes"
]);
var declareInheritedNamespaces = (element) => {
  const used = new Set;
  const note = (prefix) => {
    if (prefix !== "" && prefix !== "xml" && prefix !== "xmlns") {
      used.add(prefix);
    }
  };
  const visit = (node) => {
    if (node.type !== "element") {
      return;
    }
    const name = node.name ?? "";
    const colon = name.indexOf(":");
    if (colon !== -1) {
      note(name.slice(0, colon));
    }
    for (const [attribute, value] of Object.entries(node.attributes ?? {})) {
      if (attribute === "xmlns" || attribute.startsWith("xmlns:")) {
        continue;
      }
      const at = attribute.indexOf(":");
      if (at !== -1) {
        note(attribute.slice(0, at));
      }
      const local = at === -1 ? attribute : attribute.slice(at + 1);
      if (value !== undefined && MARKUP_COMPATIBILITY_PREFIX_LISTS.has(local)) {
        for (const token of String(value).split(/\s+/u)) {
          const tokenColon = token.indexOf(":");
          note(tokenColon === -1 ? token : token.slice(0, tokenColon));
        }
      }
    }
    for (const child of node.elements ?? []) {
      visit(child);
    }
  };
  visit(element);
  const own = element.attributes ?? {};
  const declarations = {};
  for (const prefix of used) {
    const name = `xmlns:${prefix}`;
    if (own[name] !== undefined) {
      continue;
    }
    const uri = resolveNamespaceUri(element.namespaceScope, prefix);
    if (uri !== undefined) {
      declarations[name] = uri;
    }
  }
  return Object.keys(declarations).length === 0 ? element : cloneElement(element, { attributes: { ...declarations, ...own } });
};
var OBJECT_STYLE_REFERENCES = new Set([
  "pStyle",
  "rStyle",
  "tblStyle"
]);
var leftOutOfObject = (node, hasStyle) => {
  if (node.type !== "element") {
    return false;
  }
  const local = getLocalName(node.name);
  if (local === "bookmarkStart" || local === "bookmarkEnd") {
    return true;
  }
  return hasStyle !== undefined && OBJECT_STYLE_REFERENCES.has(local) && !hasStyle(wAttr(node, "val") ?? "");
};
var transferObject = ({ atom, origin }, context) => {
  const element = atom?.element;
  if (element === undefined || element === null) {
    return Result.ok("");
  }
  let refusal = null;
  const mapRelationship = (id) => {
    const relationship = context.sourceRelationships[origin].get(id);
    if (relationship === undefined) {
      refusal ??= new TemplatePlanError({
        code: "unsupported-content",
        message: `An object refers to the missing relationship ${id}.`
      });
      return id;
    }
    const external = relationship.targetMode === "External";
    if (relationship.type === RELATIONSHIP_TYPES.hyperlink && !external) {
      refusal ??= new TemplatePlanError({
        code: "unsupported-content",
        message: "An object links to a part of the source package."
      });
      return id;
    }
    if (external) {
      return context.relationships.add({
        type: relationship.type,
        target: relationship.target,
        external
      });
    }
    const path = context.resolveSourceTarget(origin, relationship.target);
    const media = context.sourceMedia.get(path);
    if (!EMBEDDED_RELATIONSHIP_TYPES.has(relationship.type) || media === undefined) {
      refusal ??= new TemplatePlanError({
        code: "unsupported-content",
        message: "An object refers to a part other than a picture or an embedded object, which cannot be moved onto a template."
      });
      return id;
    }
    return context.relationships.add({
      type: relationship.type,
      target: context.addMedia(path, media),
      external: false
    });
  };
  const rehome = (node) => {
    if (node.type !== "element") {
      return node;
    }
    const attributes = {
      ...node.attributes
    };
    const keptChildren = node.elements?.filter((child) => !leftOutOfObject(child, context.hasStyle));
    for (const [name, value] of Object.entries(node.attributes ?? {})) {
      const colon = name.indexOf(":");
      if (value === undefined || colon === -1 || name.startsWith("xmlns:")) {
        continue;
      }
      const uri = resolveNamespaceUri(node.namespaceScope, name.slice(0, colon));
      if (OFFICE_RELATIONSHIP_NAMESPACE_URIS.has(uri ?? "")) {
        attributes[name] = mapRelationship(String(value));
      }
    }
    if (getLocalName(node.name) === "docPr" && attributes["id"] !== undefined) {
      attributes["id"] = String(context.nextDrawingId());
    }
    return cloneElement(node, {
      attributes,
      ...keptChildren === undefined ? {} : { elements: keptChildren.map(rehome) }
    });
  };
  const xml = captureVerbatimXml(declareInheritedNamespaces(rehome(element)));
  return refusal === null ? Result.ok(xml) : Result.err(refusal);
};
var wAttributesXml = (element, prefix) => Object.entries(element.attributes ?? {}).map(([name, value]) => {
  const colon = name.indexOf(":");
  if (value === undefined || colon === -1 || name.startsWith("xmlns:")) {
    return "";
  }
  const uri = resolveNamespaceUri(element.namespaceScope, name.slice(0, colon));
  return WORDPROCESSINGML_NAMESPACE_URIS.has(uri ?? "") ? ` ${prefix}:${name.slice(colon + 1)}="${escapeXmlAttribute(String(value))}"` : "";
}).join("");
var wSubtreeXml = (element, prefix) => {
  const name = wName(element);
  if (name === null) {
    return "";
  }
  const children = elementChildren(element).map((child) => wSubtreeXml(child, prefix)).join("");
  const open = `<${prefix}:${name}${wAttributesXml(element, prefix)}`;
  return children === "" ? `${open}/>` : `${open}>${children}</${prefix}:${name}>`;
};
var MARK_SPLIT = "\x00";
var insertedMarkOf = (segments) => {
  const last = segments.at(-1);
  const pieces = last === undefined || last.kind === "piece" ? [last?.piece] : last.pieces;
  const revision = pieces.at(-1)?.atom?.revision;
  return revision?.mark === true ? revision : undefined;
};
var revisionAttributesXml = ({ author, date }, { prefixes: { w }, nextRevisionId }) => ` ${w}:id="${String(nextRevisionId())}" ${w}:author="${escapeXmlAttribute(author)}"${date === null ? "" : ` ${w}:date="${escapeXmlAttribute(date)}"`}`;
var deletedContentXml = (deleted, w) => deleted.split(/(\t|\n)/u).map((part) => {
  if (part === "\t") {
    return `<${w}:tab/>`;
  }
  if (part === `
`) {
    return `<${w}:br/>`;
  }
  return part === "" ? "" : `<${w}:delText xml:space="preserve">${escapeXmlText(part)}</${w}:delText>`;
}).join("");
var pieceRunXml = (piece, context, linked) => {
  const revision = piece.atom?.revision;
  const checkbox = piece.atom?.checkbox;
  if (revision === undefined && checkbox !== undefined) {
    const mark = plainPieceRunXml(piece, context, linked);
    if (Result.isError(mark)) {
      return mark;
    }
    const { w: prefix } = context.prefixes;
    return Result.ok(`<${prefix}:sdt>${captureVerbatimXml(checkbox)}<${prefix}:sdtContent>${mark.value}</${prefix}:sdtContent></${prefix}:sdt>`);
  }
  if (revision === undefined) {
    return plainPieceRunXml(piece, context, linked);
  }
  const { w } = context.prefixes;
  if (revision.mark === true) {
    return Result.ok("");
  }
  const attributes = revisionAttributesXml(revision, context);
  if (revision.deleted === DELETED_PARAGRAPH_MARK) {
    return Result.ok(`${MARK_SPLIT}${attributes}${MARK_SPLIT}`);
  }
  if (revision.kind === "del") {
    const properties = runPropertiesXml({
      prefix: w,
      signature: piece.signature,
      rStyle: linked ? context.styles.hyperlink : null,
      escapeAttribute: escapeXmlAttribute
    });
    const deletion = `<${w}:del${attributes}><${w}:r>${properties}${deletedContentXml(revision.deleted ?? "", w)}</${w}:r></${w}:del>`;
    return Result.ok(revision.within === undefined ? deletion : `<${w}:ins${revisionAttributesXml({ kind: "ins", ...revision.within }, context)}>${deletion}</${w}:ins>`);
  }
  return plainPieceRunXml(piece, context, linked).map((runs) => runs === "" ? "" : `<${w}:ins${attributes}>${runs}</${w}:ins>`);
};
var plainPieceRunXml = (piece, context, linked) => {
  const { w } = context.prefixes;
  const properties = (rStyle) => runPropertiesXml({
    prefix: w,
    signature: piece.signature,
    rStyle,
    escapeAttribute: escapeXmlAttribute
  });
  const run = (content, rStyle = null) => `<${w}:r>${properties(rStyle ?? (linked ? context.styles.hyperlink : null))}${content}</${w}:r>`;
  switch (piece.kind) {
    case "text":
      return Result.ok(piece.text === "" ? "" : run(`<${w}:t xml:space="preserve">${escapeXmlText(piece.text)}</${w}:t>`));
    case "tab":
      return Result.ok(run(`<${w}:tab/>`));
    case "lineBreak":
      return Result.ok(run(`<${w}:br/>`));
    case "pageBreak": {
      const type = wAttr(piece.atom?.element, "type") ?? "page";
      return Result.ok(run(`<${w}:br ${w}:type="${escapeXmlAttribute(type)}"/>`));
    }
    case "noBreakHyphen":
      return Result.ok(run(`<${w}:noBreakHyphen/>`));
    case "softHyphen":
      return Result.ok(run(`<${w}:softHyphen/>`));
    case "symbol": {
      const element = piece.atom?.element;
      return Result.ok(element === undefined || element === null ? "" : run(wSubtreeXml(element, w)));
    }
    case "footnoteReference":
    case "endnoteReference": {
      const kind = piece.kind === "footnoteReference" ? "footnote" : "endnote";
      const sourceId = wAttr(piece.atom?.element, "id");
      if (sourceId === null) {
        return Result.ok("");
      }
      const style = kind === "footnote" ? context.styles.footnoteReference : context.styles.endnoteReference;
      const mark = `<${w}:${kind}Reference ${w}:id="${context.noteId(kind, sourceId)}"/>`;
      return Result.ok(style === null ? `<${w}:r><${w}:rPr><${w}:vertAlign ${w}:val="superscript"/></${w}:rPr>${mark}</${w}:r>` : `<${w}:r><${w}:rPr><${w}:rStyle ${w}:val="${escapeXmlAttribute(style)}"/></${w}:rPr>${mark}</${w}:r>`);
    }
    case "selfNumber": {
      const instruction = piece.atom?.instruction;
      return Result.ok(instruction === undefined ? "" : [
        `<${w}:fldChar ${w}:fldCharType="begin"/>`,
        `<${w}:instrText xml:space="preserve"> ${escapeXmlText(instruction)} </${w}:instrText>`,
        `<${w}:fldChar ${w}:fldCharType="end"/>`
      ].map((content) => run(content)).join(""));
    }
    case "codeField": {
      const instruction = piece.atom?.instruction;
      return Result.ok(instruction === undefined ? "" : [
        `<${w}:fldChar ${w}:fldCharType="begin"/>`,
        `<${w}:instrText xml:space="preserve"> ${escapeXmlText(instruction)} </${w}:instrText>`,
        `<${w}:fldChar ${w}:fldCharType="end"/>`
      ].map((content) => run(content)).join(""));
    }
    case "commentMark": {
      const mark = piece.atom?.comment;
      const id = mark === undefined ? null : context.commentId?.(mark) ?? null;
      if (mark === undefined || id === null) {
        return Result.ok("");
      }
      if (mark.kind === "reference") {
        const style = context.styles.commentReference;
        const look = style === null ? "" : `<${w}:rPr><${w}:rStyle ${w}:val="${escapeXmlAttribute(style)}"/></${w}:rPr>`;
        return Result.ok(`<${w}:r>${look}<${w}:commentReference ${w}:id="${id}"/></${w}:r>`);
      }
      return Result.ok(`<${w}:${mark.kind === "start" ? "commentRangeStart" : "commentRangeEnd"} ${w}:id="${id}"/>`);
    }
    case "formField": {
      const { formData, instruction } = piece.atom ?? {};
      if (formData === undefined || instruction === undefined) {
        return Result.ok("");
      }
      return Result.ok([
        `<${w}:fldChar ${w}:fldCharType="begin">${wSubtreeXml(formData, w)}</${w}:fldChar>`,
        `<${w}:instrText xml:space="preserve"> ${escapeXmlText(instruction)} </${w}:instrText>`,
        `<${w}:fldChar ${w}:fldCharType="end"/>`
      ].map((content) => run(content)).join(""));
    }
    case "object": {
      const transferred = transferObject(piece, context);
      if (Result.isError(transferred)) {
        return transferred;
      }
      return Result.ok(piece.atom?.element?.namespaceUri === MATH_NAMESPACE ? transferred.value : run(transferred.value));
    }
    default:
      return piece.kind;
  }
};
var mergedPieces = (pieces) => {
  const merged = [];
  for (const piece of pieces) {
    const last = merged.at(-1);
    if (last !== undefined && last.kind === "text" && piece.kind === "text" && last.signature === piece.signature && last.origin === piece.origin && last.atom?.revision === undefined && piece.atom?.revision === undefined && last.atom?.checkbox === undefined && piece.atom?.checkbox === undefined && last.atom?.control === piece.atom?.control && sameLink(last.link, piece.link)) {
      merged[merged.length - 1] = { ...last, text: last.text + piece.text };
    } else {
      merged.push(piece);
    }
  }
  return merged;
};
var formFieldOf = (piece, context) => {
  if (piece?.origin !== "document" || context.sourceFields === undefined) {
    return null;
  }
  for (const index of piece.atom?.fields ?? []) {
    const field = context.sourceFields[index];
    if (field !== undefined && isFormField(field)) {
      return field;
    }
  }
  return null;
};
var isWholeResult = (field, group) => field.closed && field.paragraphOrdinal === field.endParagraphOrdinal && group.map(({ text }) => text).join("") === field.result && group.every((piece) => piece.atom?.revision === undefined);
var CONTROL_DROPPED = new Set([
  "dataBinding",
  "placeholder",
  "rPr"
]);
var controlPropertiesXml = (properties, w) => wSubtreeXml(cloneElement(properties, {
  elements: elementChildren(properties).filter((child) => !CONTROL_DROPPED.has(wName(child) ?? ""))
}), w);
var controlOfPiece = (piece) => piece?.origin === "document" ? piece.atom?.control : undefined;
var piecesRunsXml = (pieces, context) => {
  const out = [];
  let plainStart = 0;
  const flushPlain = (end) => {
    if (end > plainStart) {
      const runs = controlRunsXml(pieces.slice(plainStart, end), context, formFieldRunsXml);
      if (Result.isError(runs)) {
        return runs;
      }
      out.push(runs.value);
    }
    return Result.ok(undefined);
  };
  let at = 0;
  while (at < pieces.length) {
    const field = formFieldOf(pieces[at], context);
    let end = at + 1;
    while (end < pieces.length && formFieldOf(pieces[end], context) === field) {
      end += 1;
    }
    const group = pieces.slice(at, end);
    const control = controlOfPiece(group[0]);
    const crosses = field !== null && group.some((piece) => controlOfPiece(piece) !== control);
    if (crosses) {
      const flushed = flushPlain(at);
      if (Result.isError(flushed)) {
        return flushed;
      }
      const runs = formFieldRunsXml(group, context, (inner, innerContext) => controlRunsXml(inner, innerContext, linkedRunsXml));
      if (Result.isError(runs)) {
        return runs;
      }
      out.push(runs.value);
      plainStart = end;
    }
    at = end;
  }
  const flushed = flushPlain(pieces.length);
  if (Result.isError(flushed)) {
    return flushed;
  }
  return Result.ok(out.join(""));
};
var controlRunsXml = (pieces, context, inner) => {
  const { w } = context.prefixes;
  const out = [];
  let at = 0;
  while (at < pieces.length) {
    const control = controlOfPiece(pieces[at]);
    let end = at + 1;
    while (end < pieces.length && controlOfPiece(pieces[end]) === control) {
      end += 1;
    }
    const group = pieces.slice(at, end);
    at = end;
    const runs = inner(group, context);
    if (Result.isError(runs)) {
      return runs;
    }
    const whole = control !== undefined && group.map(({ text }) => text).join("") === control.text && group.every((piece) => piece.atom?.revision === undefined);
    out.push(whole ? `<${w}:sdt>${controlPropertiesXml(control.properties, w)}<${w}:sdtContent>${runs.value}</${w}:sdtContent></${w}:sdt>` : runs.value);
  }
  return Result.ok(out.join(""));
};
var formFieldRunsXml = (pieces, context, inner = linkedRunsXml) => {
  const { w } = context.prefixes;
  const out = [];
  let at = 0;
  while (at < pieces.length) {
    const field = formFieldOf(pieces[at], context);
    let end = at + 1;
    while (end < pieces.length && formFieldOf(pieces[end], context) === field) {
      end += 1;
    }
    const group = pieces.slice(at, end);
    at = end;
    const runs = inner(group, context);
    if (Result.isError(runs)) {
      return runs;
    }
    if (field === null || field.formData === undefined || !isWholeResult(field, group)) {
      out.push(runs.value);
      continue;
    }
    const properties = runPropertiesXml({
      prefix: w,
      signature: group[0]?.signature ?? "",
      escapeAttribute: escapeXmlAttribute
    });
    const char = (content) => `<${w}:r>${properties}${content}</${w}:r>`;
    out.push([
      char(`<${w}:fldChar ${w}:fldCharType="begin">${wSubtreeXml(field.formData, w)}</${w}:fldChar>`),
      char(`<${w}:instrText xml:space="preserve"> ${escapeXmlText(field.instruction.trim())} </${w}:instrText>`),
      char(`<${w}:fldChar ${w}:fldCharType="separate"/>`),
      runs.value,
      char(`<${w}:fldChar ${w}:fldCharType="end"/>`)
    ].join(""));
  }
  return Result.ok(out.join(""));
};
var linkedRunsXml = (pieces, context) => {
  const { w, r } = context.prefixes;
  const out = [];
  let group = null;
  const flush = () => {
    if (group === null) {
      return;
    }
    out.push(`<${w}:hyperlink${group.relationshipId === null ? "" : `${context.prefixes.rDeclaration} ${r}:id="${escapeXmlAttribute(group.relationshipId)}"`}${group.anchor === null ? "" : ` ${w}:anchor="${escapeXmlAttribute(group.anchor)}"`} ${w}:history="1">${group.runs.join("")}</${w}:hyperlink>`);
    group = null;
  };
  for (const piece of mergedPieces(pieces)) {
    const target = linkTargetOf(piece, context);
    if (group !== null && (target === null || !sameLink(group.link, piece.link))) {
      flush();
    }
    const run = pieceRunXml(piece, context, target !== null);
    if (Result.isError(run)) {
      return run;
    }
    if (target === null || piece.link === null) {
      out.push(run.value);
      continue;
    }
    group ??= { ...target, link: piece.link, runs: [] };
    group.runs.push(run.value);
  }
  flush();
  return Result.ok(out.join(""));
};
var segmentsRunsXml = (segments, context, instructionOf) => {
  const out = [];
  let plain = [];
  const flush = () => {
    if (plain.length === 0) {
      return Result.ok(undefined);
    }
    const runs = piecesRunsXml(plain, context);
    plain = [];
    if (Result.isError(runs)) {
      return runs;
    }
    out.push(runs.value);
    return Result.ok(undefined);
  };
  for (const segment of segments) {
    if (segment.kind === "piece") {
      plain.push(segment.piece);
      continue;
    }
    const flushed = flush();
    if (Result.isError(flushed)) {
      return flushed;
    }
    const result = piecesRunsXml(segment.pieces, context);
    if (Result.isError(result)) {
      return result;
    }
    const instruction = instructionOf(segment) ?? panic("A resolved reference must carry its field instruction.");
    out.push(complexFieldXml({
      prefix: context.prefixes.w,
      instruction,
      resultRunsXml: result.value,
      runPropertiesXml: runPropertiesXml({
        prefix: context.prefixes.w,
        signature: segment.pieces.at(0)?.signature ?? "",
        escapeAttribute: escapeXmlAttribute
      })
    }));
  }
  const flushed = flush();
  return Result.isError(flushed) ? flushed : Result.ok(out.join(""));
};
var paragraphContentXml = ({ paragraph, bookmark, instructionOf }, context) => {
  if (bookmark === undefined) {
    return segmentsRunsXml(paragraph.segments, context, instructionOf);
  }
  const lead = paragraph.writtenLabel?.segments ?? 0;
  const label = segmentsRunsXml(paragraph.segments.slice(0, lead), context, instructionOf);
  if (Result.isError(label)) {
    return label;
  }
  const runs = segmentsRunsXml(paragraph.segments.slice(lead), context, instructionOf);
  if (Result.isError(runs)) {
    return runs;
  }
  const { w } = context.prefixes;
  return Result.ok(`${label.value}${bookmarkStartXml({ prefix: w, ...bookmark })}${runs.value}${bookmarkEndXml({ prefix: w, id: bookmark.id })}`);
};
var NO_LIST_NUM_ID = 0;
var paragraphXml = (emit, context) => {
  const { w } = context.prefixes;
  const { styleId, numbering } = emit.paragraph;
  const properties = [];
  if (styleId !== null) {
    properties.push(`<${w}:pStyle ${w}:val="${escapeXmlAttribute(styleId)}"/>`);
  }
  if (emit.paragraph.keepNext) {
    properties.push(`<${w}:keepNext/>`);
  }
  if (emit.paragraph.pageBreakBefore) {
    properties.push(`<${w}:pageBreakBefore/>`);
  }
  if (numbering.kind === "direct") {
    properties.push(`<${w}:numPr><${w}:ilvl ${w}:val="${numbering.ilvl}"/><${w}:numId ${w}:val="${numbering.numId}"/></${w}:numPr>`);
  } else if (numbering.kind === "none" && emit.styleBindsList) {
    properties.push(`<${w}:numPr><${w}:numId ${w}:val="${NO_LIST_NUM_ID}"/></${w}:numPr>`);
  }
  const { indent, tabStops } = emit.paragraph;
  if (tabStops !== null) {
    const stops = tabStops.map(({ position, alignment, leader }) => `<${w}:tab ${w}:val="${alignment}"${leader === undefined ? "" : ` ${w}:leader="${leader}"`} ${w}:pos="${String(position)}"/>`).join("");
    properties.push(`<${w}:tabs>${stops}</${w}:tabs>`);
  }
  const { spacing } = emit.paragraph;
  if (spacing !== null) {
    const sides = ["before", "after", "line"].filter((side) => spacing[side] !== undefined).map((side) => ` ${w}:${side}="${String(spacing[side])}"`).join("");
    const rule = spacing.line === undefined ? "" : ` ${w}:lineRule="${spacing.lineRule ?? "auto"}"`;
    properties.push(`<${w}:spacing${sides}${rule}/>`);
  }
  if (indent !== null) {
    const sides = ["left", "hanging", "firstLine"].filter((side) => indent[side] !== undefined).map((side) => ` ${w}:${side}="${String(indent[side])}"`).join("");
    properties.push(`<${w}:ind${sides}/>`);
  }
  const { alignment } = emit.paragraph;
  if (alignment !== null) {
    properties.push(`<${w}:jc ${w}:val="${alignment}"/>`);
  }
  const { outlineLevel } = emit.paragraph;
  if (outlineLevel !== null) {
    properties.push(`<${w}:outlineLvl ${w}:val="${String(outlineLevel)}"/>`);
  }
  if (emit.sectionXml !== null) {
    properties.push(emit.sectionXml);
  }
  const lead = emit.bookmark === undefined ? 0 : emit.paragraph.writtenLabel?.segments ?? 0;
  const label = segmentsRunsXml(emit.paragraph.segments.slice(0, lead), context, emit.instructionOf);
  if (Result.isError(label)) {
    return label;
  }
  const runs = segmentsRunsXml(emit.paragraph.segments.slice(lead), context, emit.instructionOf);
  if (Result.isError(runs)) {
    return runs;
  }
  const inserted = insertedMarkOf(emit.paragraph.segments);
  const hidden = emit.paragraph.parts.at(-1)?.block.read?.markHidden === true;
  if (inserted !== undefined || hidden) {
    const mark = `<${w}:rPr>${inserted === undefined ? "" : `<${w}:ins${revisionAttributesXml(inserted, context)}/>`}${hidden ? `<${w}:vanish/>` : ""}</${w}:rPr>`;
    properties.splice(emit.sectionXml === null ? properties.length : properties.length - 1, 0, mark);
  }
  const pPr = properties.length === 0 ? "" : `<${w}:pPr>${properties.join("")}</${w}:pPr>`;
  const [last = "", ...earlier] = (label.value + runs.value).split(MARK_SPLIT).toReversed();
  const halves = [];
  const parted = earlier.toReversed();
  for (let at = 0;at + 1 < parted.length; at += 2) {
    const style = styleId === null ? "" : `<${w}:pStyle ${w}:val="${escapeXmlAttribute(styleId)}"/>`;
    const list = numbering.kind === "direct" || emit.styleBindsList ? `<${w}:numPr><${w}:numId ${w}:val="${NO_LIST_NUM_ID}"/></${w}:numPr>` : "";
    halves.push(`<${w}:p><${w}:pPr>${style}${list}<${w}:rPr><${w}:del${parted[at + 1] ?? ""}/></${w}:rPr></${w}:pPr>${parted[at] ?? ""}</${w}:p>`);
  }
  const xml = `<${w}:p>${pPr}${last}</${w}:p>`;
  if (emit.bookmark === undefined) {
    return Result.ok(`${halves.join("")}${xml}`);
  }
  if (lead > 0 && earlier.length === 0) {
    return Result.ok(`<${w}:p>${pPr}${label.value}${bookmarkStartXml({ prefix: w, ...emit.bookmark })}${runs.value}${bookmarkEndXml({ prefix: w, id: emit.bookmark.id })}</${w}:p>`);
  }
  const wrapped = wrapParagraphContentInBookmark({
    paragraphXml: xml,
    prefixes: context.prefixes,
    ...emit.bookmark
  });
  return wrapped === null ? Result.err(new TemplatePlanError({
    code: "xml-unreadable",
    message: "A reference target could not be bookmarked.",
    blockId: emit.paragraph.parts.at(0)?.block.block.id ?? ""
  })) : Result.ok(`${halves.join("")}${wrapped}`);
};
var TABLE_LAYOUT_PROPERTIES = ["tblLayout", "tblLook"];
var ROW_PROPERTIES = [
  "gridBefore",
  "gridAfter",
  "cantSplit",
  "tblHeader"
];
var CELL_MERGE_PROPERTIES = ["gridSpan", "hMerge", "vMerge"];
var CELL_SPAN_PROPERTIES = ["tcW", ...CELL_MERGE_PROPERTIES];
var SHADING_KEPT = ["val", "color", "fill"];
var cellShadingXml = (properties, prefix) => {
  const shading = wChild(properties, "shd");
  const fill = wAttr(shading, "fill");
  if (shading === null || fill === null || fill === "auto") {
    return "";
  }
  const kept = SHADING_KEPT.map((name) => [name, wAttr(shading, name)]).filter(([, value]) => value !== null).map(([name, value]) => ` ${prefix}:${name}="${escapeXmlAttribute(value ?? "")}"`).join("");
  return `<${prefix}:shd${kept}/>`;
};
var keptChildrenXml = (properties, names, prefix) => names.map((name) => {
  const child = wChild(properties, name);
  return child === null ? "" : wSubtreeXml(child, prefix);
}).join("");
var WHOLE_WIDTH = 5000;
var tableWidthXml = (properties, prefix) => {
  const width = wChild(properties, "tblW");
  if (width === null) {
    return "";
  }
  const share = Number(wAttr(width, "w"));
  return wAttr(width, "type") === "pct" && Number.isFinite(share) && share > WHOLE_WIDTH ? `<${prefix}:tblW ${prefix}:w="${String(WHOLE_WIDTH)}" ${prefix}:type="pct"/>` : wSubtreeXml(width, prefix);
};
var markAttributesXml = (mark, context) => revisionAttributesXml({
  kind: "del",
  author: wAttr(mark, "author") ?? "",
  date: wAttr(mark, "date")
}, context);
var deletedRowXml = (row, keepsBorders, context) => {
  const { w } = context.prefixes;
  const mark = deletedRowMarkOf(row);
  const attributes = () => mark === null ? "" : markAttributesXml(mark, context);
  const deletedParagraphXml = (text) => `<${w}:p><${w}:pPr><${w}:rPr><${w}:del${attributes()}/></${w}:rPr></${w}:pPr>${text === "" ? "" : `<${w}:del${attributes()}><${w}:r>${deletedContentXml(text, w)}</${w}:r></${w}:del>`}</${w}:p>`;
  const cells = [];
  const stack = [...elementChildren(row)].toReversed();
  for (let next = stack.pop();next !== undefined; next = stack.pop()) {
    if (wName(next) === "tc") {
      const properties = wChild(next, "tcPr");
      const kept = `${keptChildrenXml(properties, CELL_SPAN_PROPERTIES, w)}${keepsBorders ? keptChildrenXml(properties, ["tcBorders"], w) : ""}`;
      const lines = rowTextOf({ ...row, elements: [next] }).split(`
`);
      cells.push(`<${w}:tc>${kept === "" ? "" : `<${w}:tcPr>${kept}</${w}:tcPr>`}${lines.map(deletedParagraphXml).join("")}</${w}:tc>`);
    } else if (wName(next) !== "trPr") {
      stack.push(...elementChildren(next).toReversed());
    }
  }
  return `<${w}:tr><${w}:trPr><${w}:del${attributes()}/></${w}:trPr>${cells.join("")}</${w}:tr>`;
};
var gridWidthsOf = (table) => wChildren(wChild(table, "tblGrid"), "gridCol").map((column) => Number(wAttr(column, "w")) || 0);
var scaledCellWidthXml = (properties, factor, prefix) => {
  const width = wChild(properties, "tcW");
  if (width === null) {
    return "";
  }
  const type = wAttr(width, "type") ?? "dxa";
  const value = Number(wAttr(width, "w"));
  return factor === null || type !== "dxa" || !Number.isFinite(value) ? wSubtreeXml(width, prefix) : `<${prefix}:tcW ${prefix}:w="${String(Math.round(value * factor))}" ${prefix}:type="dxa"/>`;
};
var tableXml = ({ table, styleId, paragraphOf, width = null }, context) => {
  const { w } = context.prefixes;
  const grid = gridWidthsOf(table);
  const gridWidth = grid.reduce((total, column) => total + column, 0);
  const factor = width === null || gridWidth <= 0 ? null : width / gridWidth;
  const blocksXml = (container) => {
    const out = [];
    for (const child of elementChildren(container)) {
      const name = wName(child);
      let result = Result.ok("");
      if (name === "p") {
        result = paragraphOf(child);
      } else if (name === "tbl") {
        result = tableXml({ table: child, styleId, paragraphOf }, context);
      } else if (name === "sdt") {
        const content = wChild(child, "sdtContent");
        result = content === null ? Result.ok("") : blocksXml(content);
      } else if (name === "customXml") {
        result = blocksXml(child);
      }
      if (Result.isError(result)) {
        return result;
      }
      out.push(result.value);
    }
    return Result.ok(out.join(""));
  };
  const cellsXml = (container) => {
    const out = [];
    for (const child of elementChildren(container)) {
      const name = wName(child);
      if (name === "tc") {
        const cellProperties = wChild(child, "tcPr");
        const kept = `${scaledCellWidthXml(cellProperties, factor, w)}${keptChildrenXml(cellProperties, CELL_MERGE_PROPERTIES, w)}${styleId === null ? `${keptChildrenXml(cellProperties, ["tcBorders"], w)}${cellShadingXml(cellProperties, w)}` : ""}${keptChildrenXml(cellProperties, ["vAlign"], w)}`;
        const blocks = blocksXml(child);
        if (Result.isError(blocks)) {
          return blocks;
        }
        const content = blocks.value.endsWith(`</${w}:p>`) ? blocks.value : `${blocks.value}<${w}:p/>`;
        out.push(`<${w}:tc>${kept === "" ? "" : `<${w}:tcPr>${kept}</${w}:tcPr>`}${content}</${w}:tc>`);
      } else if (name === "sdt") {
        const content = wChild(child, "sdtContent");
        const inner = content === null ? Result.ok("") : cellsXml(content);
        if (Result.isError(inner)) {
          return inner;
        }
        out.push(inner.value);
      } else if (name === "customXml") {
        const inner = cellsXml(child);
        if (Result.isError(inner)) {
          return inner;
        }
        out.push(inner.value);
      }
    }
    return Result.ok(out.join(""));
  };
  const rowsXml = (container) => {
    const out = [];
    for (const child of elementChildren(container)) {
      const name = wName(child);
      const deleted = keptDeletedRowOf(child);
      if (deleted !== null) {
        out.push(deletedRowXml(deleted, styleId === null, context));
      } else if (name === "tr") {
        const inserted = insertedRowMarkOf(child);
        const kept = `${keptChildrenXml(wChild(child, "trPr"), ROW_PROPERTIES, w)}${inserted === null ? "" : `<${w}:ins${markAttributesXml(inserted, context)}/>`}`;
        const cells = cellsXml(child);
        if (Result.isError(cells)) {
          return cells;
        }
        out.push(`<${w}:tr>${kept === "" ? "" : `<${w}:trPr>${kept}</${w}:trPr>`}${cells.value}</${w}:tr>`);
      } else if (name === "sdt") {
        const content = wChild(child, "sdtContent");
        const inner = content === null ? Result.ok("") : rowsXml(content);
        if (Result.isError(inner)) {
          return inner;
        }
        out.push(inner.value);
      } else if (name === "customXml") {
        const inner = rowsXml(child);
        if (Result.isError(inner)) {
          return inner;
        }
        out.push(inner.value);
      }
    }
    return Result.ok(out.join(""));
  };
  const tableProperties = wChild(table, "tblPr");
  const shownStyle = styleId ?? context.sourceTableStyle?.(table) ?? null;
  const style = shownStyle === null ? "" : `<${w}:tblStyle ${w}:val="${escapeXmlAttribute(shownStyle)}"/>`;
  const widthXml = factor === null || width === null ? tableWidthXml(tableProperties, w) : `<${w}:tblW ${w}:w="${String(width)}" ${w}:type="dxa"/>`;
  const layoutXml = factor === null ? keptChildrenXml(tableProperties, TABLE_LAYOUT_PROPERTIES, w) : `<${w}:tblLayout ${w}:type="fixed"/>${keptChildrenXml(tableProperties, ["tblLook"], w)}`;
  const properties = `${style}${widthXml}${styleId === null ? keptChildrenXml(tableProperties, ["tblBorders"], w) : ""}${layoutXml}`;
  const columns = wChildren(wChild(table, "tblGrid"), "gridCol").map((column, index) => factor === null ? wSubtreeXml(column, w) : `<${w}:gridCol ${w}:w="${String(Math.round((grid[index] ?? 0) * factor))}"/>`).join("");
  const gridXml = columns === "" ? "" : `<${w}:tblGrid>${columns}</${w}:tblGrid>`;
  const rows = rowsXml(table);
  if (Result.isError(rows)) {
    return rows;
  }
  return Result.ok(`<${w}:tbl><${w}:tblPr>${properties}</${w}:tblPr>${gridXml}${rows.value}</${w}:tbl>`);
};
var noteXml = ({ kind, id, note, source, fields }, context) => {
  const { w } = context.prefixes;
  const textStyle = kind === "footnote" ? context.styles.footnoteText : context.styles.endnoteText;
  const referenceStyle = kind === "footnote" ? context.styles.footnoteReference : context.styles.endnoteReference;
  const origin = kind === "footnote" ? "footnotes" : "endnotes";
  const pPr = textStyle === null ? "" : `<${w}:pPr><${w}:pStyle ${w}:val="${escapeXmlAttribute(textStyle)}"/></${w}:pPr>`;
  const mark = `<${w}:r><${w}:rPr>${referenceStyle === null ? `<${w}:vertAlign ${w}:val="superscript"/>` : `<${w}:rStyle ${w}:val="${escapeXmlAttribute(referenceStyle)}"/>`}</${w}:rPr><${w}:${kind}Ref/></${w}:r>`;
  const paragraphs = [];
  for (const [index, read] of note.paragraphs.entries()) {
    const runs = piecesRunsXml(paragraphPieces({ read, context: source, origin, fields }), context);
    if (Result.isError(runs)) {
      return runs;
    }
    paragraphs.push(`<${w}:p>${pPr}${index === 0 ? mark : ""}${runs.value}</${w}:p>`);
  }
  if (paragraphs.length === 0) {
    paragraphs.push(`<${w}:p>${pPr}${mark}</${w}:p>`);
  }
  return Result.ok(`<${w}:${kind} ${w}:id="${id}">${paragraphs.join("")}</${w}:${kind}>`);
};
export {
  controlPropertiesXml,
  createRelationshipsEditor,
  linkAddress,
  linkAddressKey,
  noteXml,
  paragraphContentXml,
  paragraphXml,
  segmentsRunsXml,
  tableXml,
  templateCharacterStyles,
  wSubtreeXml
};
