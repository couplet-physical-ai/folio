// src/docx/server/templatePlan/plan.ts
import { Result } from "better-result";
import { parseFieldInstruction } from "../../fieldParser.js";
import { listRenderingDefinitionsMatch } from "../../listRendering.js";
import { computeListRendering } from "../../numberingParser.js";
import { NAMESPACES } from "../../xmlParser.js";
import {
  bookmarkTargetsOf,
  tabStopsInEffect
} from "./blocks.js";
import {
  bookmarkIdsOf,
  mintRefBookmarkName,
  pagerefFieldInstruction,
  refFieldInstruction
} from "./builders.js";
import {
  emphasisDeviation,
  emphasisSignature,
  paragraphBaseline,
  readDirectEmphasis,
  withCharacterStyle,
  withOverride,
  withSignatureHighlight
} from "./emphasis.js";
import { styleNumbering } from "./labels.js";
import { PLAN_HIGHLIGHT_COLORS, planShapeIssue } from "./planShape.js";
import { DELETED_PARAGRAPH_MARK } from "./revisions.js";
import { baseSectionOf } from "./sourceHeaders.js";
import { isPageShape } from "./story.js";
import {
  TemplatePlanError
} from "./types.js";
import {
  elementChildren,
  isW,
  maxOf,
  walkElements,
  wAttr,
  wChild,
  wChildVal,
  wName
} from "./xml.js";
var resolvedTabStops = (stops, ofStyle) => {
  const own = stops.map((stop) => typeof stop === "number" ? { position: stop, alignment: "left" } : {
    position: stop.position,
    alignment: stop.alignment ?? "left",
    ...stop.leader === undefined ? {} : { leader: stop.leader }
  });
  const taken = new Set(own.map(({ position }) => position));
  const cleared = ofStyle.filter(({ position }) => !taken.has(position)).map(({ position }) => ({ position, alignment: "clear" }));
  return [...own, ...cleared].toSorted((a, b) => a.position - b.position);
};
var sameListRendering = (left, right) => {
  if (left === null || right === null) {
    return false;
  }
  const looks = ({
    startOverride: _startOverride,
    levelStarts: _levelStarts,
    ...rest
  }) => ({ ...rest, numId: 0 });
  return listRenderingDefinitionsMatch(looks(left), looks(right));
};
var SHOWS_NUMBER = /\\[nrw]\b/u;
var fieldCharOf = (run) => wName(run) === "r" ? wAttr(wChild(run, "fldChar"), "fldCharType") : null;
var fieldSeparatorRun = (paragraph) => {
  const open = [];
  for (const child of elementChildren(paragraph)) {
    const mark = fieldCharOf(child);
    if (mark === "begin") {
      open.push({ separator: null });
    } else if (mark === "end") {
      open.pop();
    } else if (mark === "separate") {
      const top = open.at(-1);
      if (top !== undefined && top.separator === null) {
        top.separator = child;
      }
    }
  }
  const [left, ...others] = open;
  return left === undefined || others.length > 0 ? null : left.separator;
};
var holdsText = (element) => {
  let text = false;
  walkElements(element, (inner) => {
    text ||= wName(inner) === "t";
  });
  return text;
};
var endsOpenField = (paragraph) => {
  const end = openFieldEndRun(paragraph);
  if (end === null) {
    return false;
  }
  const children = elementChildren(paragraph);
  return !children.slice(children.indexOf(end) + 1).some(holdsText);
};
var openFieldEndRun = (paragraph) => {
  let depth = 0;
  for (const child of elementChildren(paragraph)) {
    const mark = fieldCharOf(child);
    if (mark === "begin") {
      depth += 1;
    } else if (mark === "end") {
      if (depth === 0) {
        return child;
      }
      depth -= 1;
    }
  }
  return null;
};
var contentsWithEntries = (template, keptIds) => {
  const found = [];
  for (const field of template.story.state.fields) {
    if (field.kind !== "TOC" || !field.closed || field.nestedInCode || field.endParagraphOrdinal <= field.paragraphOrdinal) {
      continue;
    }
    const [first, ...rest] = template.story.paragraphs.slice(field.paragraphOrdinal, field.endParagraphOrdinal + 1);
    const last = rest.at(-1);
    const alone = last !== undefined && endsOpenField(last.element);
    const tailKept = last !== undefined && keptIds.has(last.block.id);
    const entries = alone || tailKept ? rest : rest.slice(0, -1);
    if (first !== undefined && last !== undefined && [first, ...entries].every(({ block, parentId }) => parentId === null && keptIds.has(block.id)) && field.resultStart >= 0 && fieldSeparatorRun(first.element) !== null && openFieldEndRun(last.element) !== null) {
      found.push({
        first,
        textKept: field.resultStart,
        rest: alone ? rest : rest.slice(0, -1),
        tail: alone || !tailKept ? null : last
      });
    }
  }
  return found;
};
var refuse = ({ code, message, blockId }) => new TemplatePlanError({
  code,
  message,
  ...blockId === undefined ? {} : { blockId }
});
var LABEL_END = /^[ \t\u00A0\n]$/u;
var MAX_LABEL_LENGTH = 40;
var ROMAN_NUMERAL = /^(?=.)M{0,3}(?:CM|CD|D?C{0,3})(?:XC|XL|L?X{0,3})(?:IX|IV|V?I{0,3})$/iu;
var LABEL_WORD = /^(?:\p{L}[\p{L}\p{M}]*\.?|§{1,2}|№|#)$/u;
var LABEL_DESIGNATOR = /^[([]?(?<core>\d+(?:[.\-\u2013]\d+)*[a-z]?|\p{L}+)[)\]]?[.:)]*$/u;
var LABEL_BULLET = /^[-\u2013\u2014\u2022\u00B7\u25AA\u25E6*]$/u;
var LABEL_SPACED_NUMBER = /^\d{1,3}\.(?:[ \u00A0]+\d{1,3}\.){1,3}$/u;
var MAX_LABEL_WORDS = 3;
var isManualLabel = (label) => {
  if (label === "" || label.length > MAX_LABEL_LENGTH) {
    return false;
  }
  if (LABEL_BULLET.test(label) || LABEL_SPACED_NUMBER.test(label)) {
    return true;
  }
  const tokens = label.split(/[ \u00A0]/u);
  const designator = tokens.at(-1) ?? "";
  const words = tokens.slice(0, -1);
  const core = LABEL_DESIGNATOR.exec(designator)?.groups?.["core"];
  return core !== undefined && words.length <= MAX_LABEL_WORDS && words.every((word) => LABEL_WORD.test(word)) && (/^\d/u.test(core) || core.length === 1 || ROMAN_NUMERAL.test(core));
};
var NOTES_OF_REFERENCE = {
  footnoteReference: "footnotes",
  endnoteReference: "endnotes"
};
var LABEL_SPACE = /^[ \t ]+/u;
var LABEL_SPACE_AND_BREAK = /^[ \t ]*(?:\n[ \t ]*)?/u;
var LEADING_SPACE = /^[ \t ]*/u;
var isBlankBlock = ({ block }) => block.text.trim() === "" && block.inlineObjects === 0;
var showsLabel = ({ block }) => block.label !== null || (block.nested ?? []).some(({ label }) => label !== null);
var withKeptColors = (deviation, effective, kept) => {
  const out = { ...deviation };
  delete out.color;
  delete out.shd;
  if (effective.color !== null && kept?.has(`color:${effective.color}`)) {
    out.color = effective.color;
  }
  if (effective.shd !== null && kept?.has(`shd:${effective.shd}`)) {
    out.shd = effective.shd;
  }
  return out;
};
var inkLength = (text) => text.replace(/\s/gu, "").length;
var withPlanColors = (document, plan) => typeof plan === "object" && plan !== null && "textColors" in plan && plan.textColors === "keep" ? { ...document, keptColors: markingColorsOf(document) } : document;
var MARKING_SHARE = 0.5;
var markingColorsOf = (document) => {
  const covered = new Map;
  let total = 0;
  const reads = [
    ...document.story.paragraphs.map(({ read }) => read),
    ...[document.footnotes, document.endnotes].flatMap(({ notes }) => notes.flatMap(({ paragraphs }) => paragraphs))
  ];
  for (const read of reads) {
    if (read === null) {
      continue;
    }
    const style = document.styles.get(read.styleId ?? document.defaultStyleId ?? "");
    const baseline = paragraphBaseline(style, document.defaultEmphasis);
    for (const atom of read.atoms) {
      const length = inkLength(atom.text);
      if (length === 0) {
        continue;
      }
      total += length;
      const effective = withOverride(withCharacterStyle(baseline, document.styles.get(wChildVal(atom.runProperties, "rStyle") ?? "")), readDirectEmphasis(atom.runProperties));
      for (const key of [
        effective.color === null ? null : `color:${effective.color}`,
        effective.shd === null ? null : `shd:${effective.shd}`
      ]) {
        if (key !== null) {
          covered.set(key, (covered.get(key) ?? 0) + length);
        }
      }
    }
  }
  return new Set([...covered].filter(([, length]) => length < total * MARKING_SHARE).map(([key]) => key));
};
var HYPERLINK_FIELD = "HYPERLINK";
var LOCATION_SWITCH = "l";
var hyperlinkFieldLink = ({
  instruction,
  kind
}) => {
  if (kind !== HYPERLINK_FIELD) {
    return null;
  }
  const { argument, switches } = parseFieldInstruction(instruction);
  const location = switches.find(({ switch: name }) => name.toLowerCase() === LOCATION_SWITCH)?.value;
  if (argument === undefined || argument === "") {
    return location === undefined || location === "" ? null : { kind: "anchor", anchor: location };
  }
  return { kind: "url", url: argument, anchor: location ?? null };
};
var NOTE_REFERENCE_KINDS = new Set([
  "footnoteReference",
  "endnoteReference"
]);
var STRIPPABLE_KINDS = new Set(["text", "tab"]);
var STRIPPABLE_WITH_BREAK = new Set([
  ...STRIPPABLE_KINDS,
  "lineBreak"
]);
var LINK_STYLE_NAMES = new Set([
  "hyperlink",
  "followedhyperlink",
  "internet link",
  "visited internet link"
]);
var HEADING_STYLE_NAME = /^(?:heading \d|title|subtitle)$/iu;
var statedOver = (style, defaults, baseline) => {
  const heading = style?.pPr?.outlineLevel?.kind === "heading" || HEADING_STYLE_NAME.test(style?.name ?? "");
  return heading ? baseline : { ...baseline, i: defaults.i, iCs: defaults.iCs };
};
var paragraphPieces = ({
  read,
  context: { styles, defaultStyleId, defaultEmphasis, keptColors },
  origin,
  fields,
  over: target
}) => {
  const style = styles.get(read.styleId ?? defaultStyleId ?? "");
  const baseline = paragraphBaseline(style, defaultEmphasis);
  const over = target ?? statedOver(style, defaultEmphasis, baseline);
  return read.atoms.map((atom) => {
    const fieldLink = atom.fields.map((index) => fields[index]).map((field) => field === undefined ? null : hyperlinkFieldLink(field)).find((link) => link !== null);
    const link = atom.link ?? fieldLink ?? null;
    let signature = "";
    if (!NOTE_REFERENCE_KINDS.has(atom.kind)) {
      const characterStyle = styles.get(wChildVal(atom.runProperties, "rStyle") ?? "");
      const isLinkLook = link !== null && LINK_STYLE_NAMES.has(characterStyle?.name?.toLowerCase() ?? "");
      const effective = withOverride(isLinkLook ? baseline : withCharacterStyle(baseline, characterStyle), readDirectEmphasis(atom.runProperties));
      signature = emphasisSignature(withKeptColors(emphasisDeviation(effective, over), effective, keptColors));
    }
    return {
      kind: atom.kind,
      text: atom.text,
      signature,
      link,
      atom,
      origin
    };
  });
};
var withCommentMarks = (pieces, marks) => {
  if (marks.length === 0) {
    return [...pieces];
  }
  const out = [];
  let next = 0;
  const placeUpTo = (atomIndex) => {
    for (let mark = marks[next];mark !== undefined && mark.atomIndex <= atomIndex; mark = marks[next]) {
      next += 1;
      out.push({
        kind: "commentMark",
        text: "",
        signature: "",
        link: mark.link,
        atom: {
          kind: "commentMark",
          text: "",
          runProperties: null,
          link: mark.link,
          element: null,
          fields: [],
          comment: { kind: mark.kind, id: mark.id }
        },
        origin: "document"
      });
    }
  };
  for (const [index, piece] of pieces.entries()) {
    placeUpTo(index);
    out.push(piece);
  }
  placeUpTo(Number.POSITIVE_INFINITY);
  return out;
};
var isHighSurrogate = (unit) => unit >= 55296 && unit <= 56319;
var isLowSurrogate = (unit) => unit >= 56320 && unit <= 57343;
var splitsCharacter = (text, offset) => offset > 0 && offset < text.length && isHighSurrogate(text.charCodeAt(offset - 1)) && isLowSurrogate(text.charCodeAt(offset));
var splitPieces = (pieces, cuts) => {
  const out = [];
  let offset = 0;
  for (const piece of pieces) {
    const start = offset;
    const end = start + piece.text.length;
    offset = end;
    const inside = piece.kind === "text" ? cuts.filter((cut) => cut > start && cut < end && !splitsCharacter(piece.text, cut - start)) : [];
    if (inside.length === 0) {
      out.push({ piece, start, end });
      continue;
    }
    let cursor = start;
    for (const cut of [...new Set(inside)].toSorted((a, b) => a - b)) {
      out.push({
        piece: {
          ...piece,
          text: piece.text.slice(cursor - start, cut - start)
        },
        start: cursor,
        end: cut
      });
      cursor = cut;
    }
    out.push({
      piece: { ...piece, text: piece.text.slice(cursor - start) },
      start: cursor,
      end
    });
  }
  return out;
};
var isSpanWithin = ({ start, end }, from, length) => Number.isInteger(start) && Number.isInteger(end) && start >= from && start < end && end <= length;
var spansOverlap = (spans) => {
  const ordered = spans.toSorted((a, b) => a.start - b.start);
  return ordered.some((span, index) => {
    const previous = ordered[index - 1];
    return previous !== undefined && span.start < previous.end;
  });
};
var partSegments = ({
  block,
  pieces,
  strippedLength,
  strippedBreak,
  references,
  highlights
}) => {
  const strippable = strippedBreak ? STRIPPABLE_WITH_BREAK : STRIPPABLE_KINDS;
  const blockId = block.block.id;
  const length = block.block.text.length;
  const badReference = (message) => Result.err(refuse({ code: "reference-span-invalid", message, blockId }));
  const badHighlight = (message) => Result.err(refuse({ code: "highlight-span-invalid", message, blockId }));
  for (const reference of references) {
    if (!isSpanWithin(reference, strippedLength, length)) {
      return badReference(`Reference span ${reference.start}-${reference.end} lies outside block ${blockId}.`);
    }
  }
  for (const highlight of highlights) {
    if (!isSpanWithin(highlight, strippedLength, length) || !PLAN_HIGHLIGHT_COLORS.has(highlight.color)) {
      return badHighlight(`Highlight ${highlight.start}-${highlight.end} (${highlight.color}) does not fit block ${blockId}.`);
    }
  }
  if (spansOverlap(references)) {
    return badReference(`Reference spans overlap in block ${blockId}.`);
  }
  if (spansOverlap(highlights)) {
    return badHighlight(`Highlight spans overlap in block ${blockId}.`);
  }
  const ordered = references.toSorted((a, b) => a.start - b.start);
  const split = splitPieces(pieces, [
    strippedLength,
    ...references.flatMap(({ start, end }) => [start, end]),
    ...highlights.flatMap(({ start, end }) => [start, end])
  ]);
  const boundaries = new Set([0, ...split.map(({ end }) => end)]);
  if (!boundaries.has(strippedLength)) {
    return Result.err(refuse({
      code: "strip-label-mismatch",
      message: `The label to strip from block ${blockId} ends inside a character or mark.`,
      blockId
    }));
  }
  for (const { start, end } of references) {
    if (!boundaries.has(start) || !boundaries.has(end)) {
      return badReference(`Reference span ${start}-${end} in block ${blockId} cuts a character or mark.`);
    }
  }
  for (const { start, end } of highlights) {
    if (!boundaries.has(start) || !boundaries.has(end)) {
      return badHighlight(`Highlight ${start}-${end} in block ${blockId} cuts a character or mark.`);
    }
  }
  for (const { piece, start, end } of split) {
    if (piece.atom?.revision === undefined) {
      continue;
    }
    if (strippedLength > 0 && start < strippedLength) {
      return Result.err(refuse({
        code: "strip-label-mismatch",
        message: `The label to strip from block ${blockId} holds a tracked change.`,
        blockId
      }));
    }
    const cited = references.find((reference) => start <= reference.end && end >= reference.start);
    if (cited !== undefined) {
      return badReference(`Reference span ${cited.start}-${cited.end} in block ${blockId} holds a tracked change.`);
    }
  }
  const positioned = [];
  for (const entry of split) {
    const empty = entry.start === entry.end;
    if (entry.end <= strippedLength && !empty) {
      if (!strippable.has(entry.piece.kind)) {
        return Result.err(refuse({
          code: "strip-label-mismatch",
          message: `The label to strip from block ${blockId} covers more than text.`,
          blockId
        }));
      }
      continue;
    }
    const highlight = highlights.find(({ start, end }) => entry.start >= start && entry.end <= end && !empty);
    if (highlight !== undefined && !NOTE_REFERENCE_KINDS.has(entry.piece.kind)) {
      entry.piece = {
        ...entry.piece,
        signature: withSignatureHighlight(entry.piece.signature, highlight.color)
      };
    }
    positioned.push(entry);
  }
  const segments = [];
  let open;
  let held = [];
  const close = () => {
    const closed = closeReference();
    segments.push(...held.map((piece) => ({ kind: "piece", piece })));
    held = [];
    return closed;
  };
  const closeReference = () => {
    if (open === undefined) {
      return Result.ok(undefined);
    }
    const replacedText = open.pieces.map(({ text }) => text).join("");
    const first = open.pieces.at(0);
    const { reference } = open;
    if (first === undefined || replacedText === reference.expectedText) {
      segments.push({
        kind: "reference",
        reference,
        replacedText,
        pieces: open.pieces.map((piece) => ({ ...piece, link: null }))
      });
    } else if (open.pieces.some(({ signature }) => signature !== first.signature)) {
      return badReference(`Reference span ${reference.start}-${reference.end} in block ${blockId} changes text that is emphasised in part.`);
    } else {
      segments.push({
        kind: "reference",
        reference,
        replacedText,
        pieces: [
          {
            kind: "text",
            text: reference.expectedText,
            signature: first.signature,
            link: null,
            atom: null,
            origin: first.origin
          }
        ]
      });
    }
    open = undefined;
    return Result.ok(undefined);
  };
  for (const { piece, start, end } of positioned) {
    const empty = start === end;
    const reference = ordered.find((candidate) => empty ? start > candidate.start && start < candidate.end : start >= candidate.start && end <= candidate.end);
    if (reference === undefined) {
      const closed = close();
      if (Result.isError(closed)) {
        return closed;
      }
      segments.push({ kind: "piece", piece });
      continue;
    }
    if (piece.kind === "commentMark") {
      held.push(piece);
      continue;
    }
    if (piece.kind !== "text") {
      return badReference(`Reference span ${reference.start}-${reference.end} in block ${blockId} covers more than text.`);
    }
    if (empty) {
      continue;
    }
    if (open !== undefined && open.reference !== reference) {
      const closed = close();
      if (Result.isError(closed)) {
        return closed;
      }
    }
    open ??= { reference, pieces: [] };
    open.pieces.push(piece);
  }
  const closed = close();
  return Result.isError(closed) ? closed : Result.ok(segments);
};
var SEPARATOR_PIECES = {
  lineBreak: {
    kind: "lineBreak",
    text: `
`,
    signature: "",
    link: null,
    atom: null,
    origin: "document"
  },
  space: {
    kind: "text",
    text: " ",
    signature: "",
    link: null,
    atom: null,
    origin: "document"
  },
  none: null
};
var segmentPieces = (segments) => segments.flatMap((segment) => segment.kind === "piece" ? [segment.piece] : segment.pieces);
var piecesContent = (pieces) => {
  const signatures = [];
  let text = "";
  for (const piece of pieces) {
    text += piece.text;
    for (let unit = 0;unit < piece.text.length; unit += 1) {
      signatures.push(piece.signature);
    }
  }
  return { text, signatures };
};
var isTableItem = (item) => item.kind === "table" || item.kind === "template" && item.block.block.kind === "table";
var partTables = (items) => {
  for (let index = items.length - 1;index >= 0; index -= 1) {
    const item = items[index];
    const next = items[index + 1];
    if (item !== undefined && isTableItem(item) && (next === undefined || isTableItem(next))) {
      items.splice(index + 1, 0, { kind: "separator" });
    }
  }
};
var plainPiece = (kind, text) => ({
  kind,
  text,
  signature: "",
  link: null,
  atom: null,
  origin: "document"
});
var labelPieces = ({
  label,
  suffix
}) => {
  const pieces = [plainPiece("text", label)];
  if (suffix === "tab") {
    pieces.push(plainPiece("tab", "\t"));
  } else if (suffix === "space") {
    pieces.push(plainPiece("text", " "));
  }
  return pieces;
};
var SHA256 = /^[0-9a-f]{64}$/u;
var TRANSITIONAL_WORDPROCESSINGML = NAMESPACES.w;
var groupByBlock = (entries) => {
  const groups = new Map;
  for (const entry of entries) {
    const group = groups.get(entry.blockId);
    if (group === undefined) {
      groups.set(entry.blockId, [entry]);
    } else {
      group.push(entry);
    }
  }
  return groups;
};
var resolvePlan = (source, template, plan) => {
  const invalid = (message) => Result.err(refuse({ code: "plan-invalid", message }));
  const unsupported = (message, blockId) => Result.err(refuse({
    code: "unsupported-content",
    message,
    ...blockId === undefined ? {} : { blockId }
  }));
  const shapeIssue = planShapeIssue(plan);
  if (shapeIssue !== null) {
    return invalid(shapeIssue);
  }
  if (!SHA256.test(plan.sourceSha256) || plan.sourceSha256 !== source.manifest.sha256) {
    return Result.err(refuse({
      code: "sha-mismatch",
      message: "The plan was made for another source document."
    }));
  }
  if (plan.templateSha256 !== template.manifest.sha256) {
    return Result.err(refuse({
      code: "sha-mismatch",
      message: "The plan was made for another template."
    }));
  }
  for (const [name, analyzed] of [
    ["source", source],
    ["template", template]
  ]) {
    if (analyzed.document.root.namespaceUri !== TRANSITIONAL_WORDPROCESSINGML) {
      return unsupported(`The ${name} is not a Transitional WordprocessingML package.`);
    }
  }
  if (source.manifest.trackedChanges > 0 && source.manifest.trackedChangesKept === undefined) {
    return Result.err(refuse({
      code: "tracked-changes",
      message: `The source holds ${source.manifest.trackedChanges} tracked change(s); resolve them first.`
    }));
  }
  for (const state of [
    source.story.state,
    source.footnotes.state,
    source.endnotes.state
  ]) {
    if (state.open.length > 0 || state.strayFieldEnds > 0) {
      return unsupported("The source holds complex field marks that do not pair up.");
    }
  }
  const unreadBlock = source.story.unreadBlocks.at(0);
  if (unreadBlock !== undefined) {
    return unsupported(`The source holds block-level ${unreadBlock} content that cannot be moved onto a template.`);
  }
  const references = plan.references ?? [];
  const highlights = plan.highlights ?? [];
  const freezeKinds = plan.fields?.freezeKinds ?? [];
  const patches = plan.numberingPatches ?? [];
  const templateNumbering = template.numbering;
  const usedNumIds = (templateNumbering?.definitions.nums ?? []).map(({ numId }) => numId);
  let nextNumId = maxOf(usedNumIds, 0) + 1;
  const mints = new Map;
  const sourceLists = new Map;
  const paragraphStyle = (styleId, blockId) => {
    if (styleId === undefined) {
      return Result.ok(null);
    }
    return template.styles.get(styleId)?.type === "paragraph" ? Result.ok(styleId) : Result.err(refuse({
      code: "style-unknown",
      message: `The template has no paragraph style ${styleId}.`,
      blockId
    }));
  };
  const resolveNumbering = ({
    numbering,
    styleId,
    blockId,
    ordinal
  }) => {
    if (numbering === undefined) {
      return Result.ok({ kind: "style" });
    }
    if (numbering === null) {
      return Result.ok({ kind: "none" });
    }
    const unknown = (message) => Result.err(refuse({ code: "numbering-unknown", message, blockId }));
    const { numId, ilvl, restartFrom, baseNumId, group, sourceNumId } = numbering;
    if (templateNumbering === null) {
      return unknown("The template has no numbering definitions.");
    }
    if (sourceNumId !== undefined) {
      if (source.numbering === null || computeListRendering({ numId: sourceNumId, ilvl }, source.numbering) === null) {
        return unknown(`The source has no list ${sourceNumId} with level ${ilvl}.`);
      }
      let carried = sourceLists.get(sourceNumId);
      if (carried === undefined) {
        carried = { sourceNumId, numId: nextNumId };
        nextNumId += 1;
        sourceLists.set(sourceNumId, carried);
      }
      return Result.ok({ kind: "direct", numId: carried.numId, ilvl });
    }
    const mintsInstance = numId === "new" || restartFrom !== undefined || group !== undefined;
    if (!mintsInstance) {
      return computeListRendering({ numId, ilvl }, templateNumbering) === null ? unknown(`The template has no list ${numId} with level ${ilvl}.`) : Result.ok({ kind: "direct", numId, ilvl });
    }
    let base = numId === "new" ? baseNumId : numId;
    if (base === undefined) {
      const bound = styleNumbering(styleId ?? template.defaultStyleId, template.styles, templateNumbering);
      base = bound?.kind === "reference" ? bound.numId : undefined;
    }
    const abstractNumId = base === undefined ? null : templateNumbering.getAbstractNumId(base);
    const baseLevel = base === undefined ? null : computeListRendering({ numId: base, ilvl }, templateNumbering);
    if (base === undefined || abstractNumId === null || baseLevel === null) {
      return unknown(`Block ${blockId} starts a list the template does not define.`);
    }
    const key = group === undefined ? `item:${ordinal}` : `group:${group}`;
    let mint = mints.get(key);
    if (mint === undefined) {
      const patchedStart = patches.find((patch) => patch.abstractNumId === abstractNumId && patch.ilvl === ilvl)?.start;
      mint = {
        key,
        numId: nextNumId,
        baseNumId: base,
        abstractNumId,
        starts: new Map([
          [
            ilvl,
            restartFrom ?? patchedStart ?? baseLevel.levelStarts?.at(ilvl) ?? 1
          ]
        ])
      };
      nextNumId += 1;
      mints.set(key, mint);
      return Result.ok({ kind: "direct", numId: mint.numId, ilvl });
    }
    if (mint.baseNumId !== base && (mint.abstractNumId !== abstractNumId || !sameListRendering(computeListRendering({ numId: mint.baseNumId, ilvl }, templateNumbering), baseLevel))) {
      return invalid(`List group ${key} spans two lists.`);
    }
    if (restartFrom !== undefined) {
      const known = mint.starts.get(ilvl);
      if (known !== undefined && known !== restartFrom) {
        return invalid(`List group ${key} restarts level ${ilvl} from two different numbers.`);
      }
      mint.starts.set(ilvl, restartFrom);
    }
    return Result.ok({ kind: "direct", numId: mint.numId, ilvl });
  };
  const referencesByBlock = groupByBlock(references);
  const highlightsByBlock = groupByBlock(highlights);
  const byBlockId = new Map;
  const placed = new Set;
  const place = (block) => {
    const { id } = block.block;
    if (placed.has(id)) {
      return Result.err(refuse({
        code: "block-placed-twice",
        message: `Source block ${id} is placed more than once.`,
        blockId: id
      }));
    }
    placed.add(id);
    return Result.ok(undefined);
  };
  const resolveParagraph = ({
    parts,
    separators,
    styleId,
    numbering,
    placement,
    ordinal,
    pageBreakBefore = false,
    keepNext = false,
    indent,
    tabStops,
    tabStopsOnly = false,
    alignment,
    outlineLevel,
    spacing,
    endsSection,
    emphasis
  }) => {
    const first = parts.at(0);
    if (first === undefined) {
      return invalid("A plan item names no source block.");
    }
    const firstId = first.block.block.id;
    const style = paragraphStyle(styleId, firstId);
    if (Result.isError(style)) {
      return style;
    }
    const over = emphasis === "source" ? paragraphBaseline(template.styles.get(style.value ?? template.defaultStyleId ?? ""), template.defaultEmphasis) : undefined;
    const resolvedNumbering = resolveNumbering({
      numbering,
      styleId: style.value,
      blockId: firstId,
      ordinal
    });
    if (Result.isError(resolvedNumbering)) {
      return resolvedNumbering;
    }
    const segments = [];
    const resolvedParts = [];
    let writtenLabel = null;
    for (const [index, planned] of parts.entries()) {
      const { block, stripLabel, stripLabelBreak } = planned;
      const { id, text } = block.block;
      if (block.read === null) {
        return invalid(`Block ${id} is a table and cannot be joined or slotted.`);
      }
      const endsInInsertedMark = block.read.atoms.some(({ revision }) => revision?.mark === true);
      const holdsDeletedMark = block.read.atoms.some(({ revision }) => revision?.deleted === DELETED_PARAGRAPH_MARK);
      if (endsInInsertedMark && index < parts.length - 1 || placement === "slot" && (endsInInsertedMark || holdsDeletedMark)) {
        return Result.err(refuse({
          code: "merge-invalid",
          message: placement === "slot" ? `Block ${id} holds a tracked paragraph mark and cannot fill a paragraph of the template.` : `Block ${id} ends in a tracked paragraph mark and cannot join the next block.`,
          blockId: id
        }));
      }
      const placedOnce = place(block);
      if (Result.isError(placedOnce)) {
        return placedOnce;
      }
      const unread = block.read.unsupported.at(0);
      if (unread !== undefined) {
        return unsupported(`Block ${id} holds ${unread} content that cannot be moved onto a template.`, id);
      }
      let strippedPrefix = "";
      if (stripLabel !== undefined) {
        const lead = LEADING_SPACE.exec(text)?.[0] ?? "";
        const labelEnd = lead.length + stripLabel.length;
        if (!isManualLabel(stripLabel) || !text.startsWith(stripLabel, lead.length) || !(labelEnd === text.length || LABEL_END.test(text.charAt(labelEnd)))) {
          return Result.err(refuse({
            code: "strip-label-mismatch",
            message: `Block ${id} does not start with the label to strip.`,
            blockId: id
          }));
        }
        const blank = stripLabelBreak === true ? LABEL_SPACE_AND_BREAK : LABEL_SPACE;
        strippedPrefix = text.slice(0, labelEnd + (blank.exec(text.slice(labelEnd))?.[0].length ?? 0));
      }
      let droppedLead = null;
      if (planned.dropLead !== undefined) {
        const lead = LEADING_SPACE.exec(text)?.[0] ?? "";
        const leadEnd = lead.length + planned.dropLead.text.length;
        const dropped = text.slice(0, leadEnd + (LABEL_SPACE.exec(text.slice(leadEnd))?.[0].length ?? 0));
        if (planned.dropLead.text.trim() === "" || !text.startsWith(planned.dropLead.text, lead.length) || text.slice(dropped.length).trim() === "") {
          return Result.err(refuse({
            code: "strip-label-mismatch",
            message: `Block ${id} does not start with the lead to drop, or holds nothing behind it.`,
            blockId: id
          }));
        }
        droppedLead = {
          text: dropped,
          shownByTemplateBlockId: planned.dropLead.shownByTemplateBlockId
        };
      }
      const read = paragraphPieces({
        read: block.read,
        context: source,
        origin: "document",
        fields: source.story.state.fields,
        ...over === undefined ? {} : { over }
      });
      const every = plan.comments === "keep" ? withCommentMarks(read, block.read.commentMarks) : read;
      const kept = planned.dropPageShapes === true ? every.filter(({ kind, atom }) => !(kind === "object" && atom?.element !== null && atom?.element !== undefined && isPageShape(atom.element))) : every;
      const part = partSegments({
        block,
        pieces: kept,
        strippedLength: droppedLead === null ? strippedPrefix.length : droppedLead.text.length,
        strippedBreak: stripLabelBreak === true,
        references: referencesByBlock.get(id) ?? [],
        highlights: highlightsByBlock.get(id) ?? []
      });
      if (Result.isError(part)) {
        return part;
      }
      if (index > 0) {
        const separator = SEPARATOR_PIECES[separators[index - 1] ?? "none"];
        if (separator !== null) {
          segments.push({ kind: "piece", piece: separator });
        }
      }
      const written = planned.labelAsText ? block.label?.asText ?? null : null;
      if (planned.labelAsText) {
        if (written === null) {
          return Result.err(refuse({
            code: "label-not-writable",
            message: `Block ${id} shows no automatic label that can be written as text.`,
            blockId: id
          }));
        }
        if (stripLabel !== undefined || index === 0 && resolvedNumbering.value.kind !== "none") {
          return invalid(`Block ${id} takes its label as text and can neither lose a typed label nor join a list.`);
        }
        const writtenPieces = labelPieces(written);
        if (index === 0) {
          writtenLabel = {
            segments: writtenPieces.length,
            text: writtenPieces.map((piece) => piece.text).join("")
          };
        }
        segments.push(...writtenPieces.map((piece) => ({
          kind: "piece",
          piece
        })));
      }
      segments.push(...part.value);
      resolvedParts.push({
        block,
        strippedPrefix,
        droppedPageShapes: every.length - kept.length,
        droppedLead,
        labelAsText: written?.label ?? null
      });
    }
    const pieces = segmentPieces(segments);
    for (const piece of pieces) {
      const notes = NOTES_OF_REFERENCE[piece.kind];
      if (notes === undefined) {
        continue;
      }
      const noteId = wAttr(piece.atom?.element, "id") ?? "";
      const note = source[notes].byId.get(noteId);
      if (note === undefined) {
        return unsupported(`Block ${firstId} refers to note ${noteId}, which the source does not hold.`, firstId);
      }
      const unread = note.paragraphs.flatMap((read) => read.unsupported).at(0) ?? (note.hasOtherBlocks ? "table" : undefined);
      if (unread !== undefined) {
        return unsupported(`Note ${noteId} holds ${unread} content that cannot be moved onto a template.`, firstId);
      }
    }
    const paragraph = {
      parts: resolvedParts,
      styleId: style.value,
      numbering: resolvedNumbering.value,
      segments,
      writtenLabel,
      ...piecesContent(pieces),
      inlineObjects: pieces.filter(({ kind }) => kind === "object").length,
      placement,
      pageBreakBefore,
      keepNext,
      indent: indent ?? null,
      tabStops: tabStops === undefined ? null : resolvedTabStops(tabStops, tabStopsOnly ? tabStopsInEffect(template.styles.get(style.value ?? template.defaultStyleId ?? "")?.pPr?.tabs, null) : []),
      alignment: alignment ?? null,
      outlineLevel: outlineLevel ?? null,
      spacing: spacing ?? null,
      endsSection: endsSection ?? null
    };
    for (const { block } of resolvedParts) {
      byBlockId.set(block.block.id, paragraph);
    }
    return Result.ok(paragraph);
  };
  const sourceTopLevel = (id) => {
    const block = source.story.byId.get(id);
    if (block === undefined || block.parentId !== null) {
      return Result.err(refuse({
        code: "unknown-block",
        message: block === undefined ? `The source has no block ${id}.` : `Block ${id} sits in a table and is placed with it.`,
        blockId: id
      }));
    }
    return Result.ok(block);
  };
  const resolveTable = (block, item, tableOrdinal) => {
    const { id } = block.block;
    if (item.mergeNext !== undefined || item.stripLabel !== undefined || item.stripLabelBreak !== undefined || item.labelAsText !== undefined || item.dropPageShapes !== undefined || item.pageBreakBefore !== undefined || item.keepNext !== undefined || item.indent !== undefined || item.tabStops !== undefined || item.tabStopsOnly !== undefined || item.alignment !== undefined || item.spacing !== undefined || item.endsSection !== undefined || item.emphasis !== undefined || item.numbering !== undefined) {
      return invalid(`Table ${id} takes a style and nested placements only.`);
    }
    if (item.styleId !== undefined && template.styles.get(item.styleId)?.type !== "table") {
      return Result.err(refuse({
        code: "style-unknown",
        message: `The template has no table style ${item.styleId}.`,
        blockId: id
      }));
    }
    const placedOnce = place(block);
    if (Result.isError(placedOnce)) {
      return placedOnce;
    }
    const overrides = new Map((item.nested ?? []).map((nested) => [nested.blockId, nested]));
    const cells = new Map;
    const nestedBlocks = source.story.order.filter((candidate) => candidate.topLevelId === id && candidate !== block);
    for (const nested of nestedBlocks) {
      if (nested.read === null) {
        const placedTable = place(nested);
        if (Result.isError(placedTable)) {
          return placedTable;
        }
        continue;
      }
      const override = overrides.get(nested.block.id);
      overrides.delete(nested.block.id);
      const paragraph = resolveParagraph({
        parts: [
          {
            block: nested,
            stripLabel: override?.stripLabel,
            labelAsText: override?.labelAsText === true,
            dropPageShapes: override?.dropPageShapes === true
          }
        ],
        separators: [],
        styleId: override?.styleId ?? item.cellStyleId,
        numbering: override?.numbering,
        placement: "nested",
        ordinal: tableOrdinal * 1e6 + nested.block.index,
        keepNext: override?.keepNext === true,
        indent: override?.indent,
        tabStops: override?.tabStops,
        tabStopsOnly: override?.tabStopsOnly === true,
        alignment: override?.alignment,
        spacing: override?.spacing
      });
      if (Result.isError(paragraph)) {
        return paragraph;
      }
      cells.set(nested.element, paragraph.value);
    }
    const stray = [...overrides.keys()].at(0);
    if (stray !== undefined) {
      return Result.err(refuse({
        code: "unknown-block",
        message: `Table ${id} holds no paragraph ${stray}.`,
        blockId: stray
      }));
    }
    return Result.ok({
      kind: "table",
      block,
      styleId: item.styleId ?? null,
      width: item.width ?? null,
      cells
    });
  };
  const items = [];
  const nestedSlots = [];
  const keptTemplateBlocks = [];
  const keptTemplateIds = new Set;
  const slottedTemplateIds = new Set;
  const pendingNestedSlots = [];
  const leadShowers = [];
  let ordinal = 0;
  for (let index = 0;index < plan.body.length; index += 1) {
    const item = plan.body[index];
    ordinal += 1;
    if (item === undefined) {
      continue;
    }
    switch (item.kind) {
      case "template": {
        for (const id of item.templateBlockIds) {
          const block = template.story.byId.get(id);
          if (block === undefined || block.parentId !== null) {
            return Result.err(refuse({
              code: "unknown-block",
              message: `The template has no top-level block ${id}.`,
              blockId: id
            }));
          }
          if (keptTemplateIds.has(id) || slottedTemplateIds.has(id)) {
            return Result.err(refuse({
              code: "block-placed-twice",
              message: `Template block ${id} is placed more than once.`,
              blockId: id
            }));
          }
          keptTemplateIds.add(id);
          keptTemplateBlocks.push(block);
          items.push({ kind: "template", block });
        }
        break;
      }
      case "source": {
        const block = sourceTopLevel(item.blockId);
        if (Result.isError(block)) {
          return block;
        }
        if (block.value.block.hash !== item.hash) {
          return Result.err(refuse({
            code: "hash-mismatch",
            message: `Block ${item.blockId} does not have the hash the plan pins.`,
            blockId: item.blockId
          }));
        }
        if (block.value.read === null) {
          const table = resolveTable(block.value, item, ordinal);
          if (Result.isError(table)) {
            return table;
          }
          items.push(table.value);
          break;
        }
        const parts = [
          {
            block: block.value,
            stripLabel: item.stripLabel,
            stripLabelBreak: item.stripLabelBreak === true,
            labelAsText: item.labelAsText === true,
            dropPageShapes: item.dropPageShapes === true
          }
        ];
        const separators = [];
        let merge = item.mergeNext;
        while (merge !== undefined) {
          const next = plan.body[index + 1];
          const nextBlock = next?.kind === "source" ? sourceTopLevel(next.blockId) : undefined;
          if (next?.kind !== "source" || nextBlock === undefined || Result.isError(nextBlock) || nextBlock.value.read === null) {
            return Result.err(refuse({
              code: "merge-invalid",
              message: `Block ${item.blockId} can only join a source paragraph placed right after it.`,
              blockId: item.blockId
            }));
          }
          if (nextBlock.value.block.hash !== next.hash) {
            return Result.err(refuse({
              code: "hash-mismatch",
              message: `Block ${next.blockId} does not have the hash the plan pins.`,
              blockId: next.blockId
            }));
          }
          if (next.styleId !== undefined || next.numbering !== undefined || next.cellStyleId !== undefined || next.width !== undefined || next.nested !== undefined || next.pageBreakBefore !== undefined || next.keepNext !== undefined || next.indent !== undefined || next.tabStops !== undefined || next.tabStopsOnly !== undefined || next.alignment !== undefined || next.spacing !== undefined || next.endsSection !== undefined || next.emphasis !== undefined) {
            return Result.err(refuse({
              code: "merge-invalid",
              message: `Block ${next.blockId} joins the paragraph before it and cannot carry a style, a list, a page start, a format or a section end of its own.`,
              blockId: next.blockId
            }));
          }
          separators.push(merge);
          parts.push({
            block: nextBlock.value,
            stripLabel: next.stripLabel,
            stripLabelBreak: next.stripLabelBreak === true,
            labelAsText: next.labelAsText === true,
            dropPageShapes: next.dropPageShapes === true
          });
          merge = next.mergeNext;
          index += 1;
        }
        const paragraph = resolveParagraph({
          parts,
          separators,
          styleId: item.styleId,
          numbering: item.numbering,
          placement: "body",
          ordinal,
          pageBreakBefore: item.pageBreakBefore === true,
          keepNext: item.keepNext === true,
          indent: item.indent,
          tabStops: item.tabStops,
          tabStopsOnly: item.tabStopsOnly === true,
          alignment: item.alignment,
          outlineLevel: item.outlineLevel,
          spacing: item.spacing,
          endsSection: item.endsSection,
          emphasis: item.emphasis
        });
        if (Result.isError(paragraph)) {
          return paragraph;
        }
        items.push({ kind: "paragraph", paragraph: paragraph.value });
        break;
      }
      case "slot": {
        const templateBlock = template.story.byId.get(item.templateBlockId);
        if (templateBlock === undefined || templateBlock.read === null || !Array.isArray(item.sourceBlockIds)) {
          return Result.err(refuse({
            code: "unknown-block",
            message: `The template has no paragraph ${item.templateBlockId} to fill.`,
            blockId: item.templateBlockId
          }));
        }
        if (keptTemplateIds.has(item.templateBlockId) || slottedTemplateIds.has(item.templateBlockId)) {
          return Result.err(refuse({
            code: "block-placed-twice",
            message: `Template block ${item.templateBlockId} is placed more than once.`,
            blockId: item.templateBlockId
          }));
        }
        slottedTemplateIds.add(item.templateBlockId);
        if (item.dropLead !== undefined && (typeof item.dropLead.text !== "string" || typeof item.dropLead.shownByTemplateBlockId !== "string")) {
          return invalid(`Slot ${item.templateBlockId} names a lead to drop without its text or the paragraph that shows it.`);
        }
        const parts = [];
        for (const [position, id] of item.sourceBlockIds.entries()) {
          const block = sourceTopLevel(id);
          if (Result.isError(block)) {
            return block;
          }
          parts.push({
            block: block.value,
            stripLabel: undefined,
            labelAsText: false,
            ...position === 0 && item.dropLead !== undefined ? { dropLead: item.dropLead } : {}
          });
        }
        if (item.dropLead !== undefined) {
          leadShowers.push({
            templateBlockId: item.dropLead.shownByTemplateBlockId,
            slotId: item.templateBlockId
          });
        }
        const paragraph = resolveParagraph({
          parts,
          separators: parts.slice(1).map(() => "lineBreak"),
          styleId: undefined,
          numbering: undefined,
          placement: "slot",
          ordinal
        });
        if (Result.isError(paragraph)) {
          return paragraph;
        }
        const slot = { templateBlock, paragraph: paragraph.value };
        if (templateBlock.parentId === null) {
          items.push({ kind: "slot", ...slot });
        } else {
          pendingNestedSlots.push(slot);
        }
        break;
      }
      default:
        return invalid(`Body item ${index} has an unknown kind.`);
    }
  }
  for (const slot of pendingNestedSlots) {
    if (!keptTemplateIds.has(slot.templateBlock.topLevelId)) {
      return Result.err(refuse({
        code: "unknown-block",
        message: `Slot ${slot.templateBlock.block.id} sits in a template table the plan does not keep.`,
        blockId: slot.templateBlock.block.id
      }));
    }
    nestedSlots.push(slot);
  }
  const emptied = [];
  for (const id of plan.emptyTemplateBlockIds ?? []) {
    const block = template.story.byId.get(id);
    if (block === undefined || block.read === null || block.parentId === null || !keptTemplateIds.has(block.topLevelId) || slottedTemplateIds.has(id) || emptied.includes(block)) {
      return Result.err(refuse({
        code: "unknown-block",
        message: `Template block ${id} is no paragraph of a kept template table that the plan may empty once.`,
        blockId: id
      }));
    }
    emptied.push(block);
  }
  for (const { templateBlockId, slotId } of leadShowers) {
    const shower = template.story.byId.get(templateBlockId);
    if (shower === undefined || shower.read === null || shower.block.text.trim() === "" || !keptTemplateIds.has(shower.topLevelId) || slottedTemplateIds.has(templateBlockId) || emptied.includes(shower)) {
      return Result.err(refuse({
        code: "unknown-block",
        message: `Template block ${templateBlockId} is no kept paragraph with text that could show the field of slot ${slotId}.`,
        blockId: templateBlockId
      }));
    }
  }
  partTables(items);
  const splitsSections = plan.lastSection !== undefined || items.some((item) => item.kind === "paragraph" && item.paragraph.endsSection !== null);
  if (splitsSections && wChild(template.body, "sectPr") === null) {
    return invalid("The template has no last section to build the plan's sections from.");
  }
  if (plan.bodySection !== undefined && baseSectionOf(template.body, plan.bodySection) === null) {
    return invalid(`The template has no section ${String(plan.bodySection)} to build the output from.`);
  }
  const keptPosition = new Map;
  for (const [position, item] of items.entries()) {
    if (item.kind === "template") {
      keptPosition.set(item.block.block.id, position);
    }
  }
  const templateOrder = template.story.topLevel.map(({ block }) => block.id);
  const slots = [
    ...nestedSlots,
    ...items.flatMap((item) => item.kind === "slot" ? [item] : []),
    ...emptied.map((templateBlock) => ({ templateBlock }))
  ];
  for (const field of template.story.state.fields) {
    const lastOrdinal = field.closed ? field.endParagraphOrdinal : Number.POSITIVE_INFINITY;
    if (lastOrdinal === field.paragraphOrdinal) {
      continue;
    }
    const slotted = slots.find(({ templateBlock }) => {
      const slotOrdinal = templateBlock.read?.ordinal ?? -1;
      return slotOrdinal >= field.paragraphOrdinal && slotOrdinal <= lastOrdinal;
    });
    if (slotted !== undefined) {
      return Result.err(refuse({
        code: "plan-invalid",
        message: `Slot ${slotted.templateBlock.block.id} lies inside a ${field.kind} field that runs over several paragraphs.`,
        blockId: slotted.templateBlock.block.id
      }));
    }
    const from = templateOrder.indexOf(template.story.paragraphs[field.paragraphOrdinal]?.topLevelId ?? "");
    const endParagraph = field.closed ? template.story.paragraphs[field.endParagraphOrdinal] : undefined;
    const tailFree = field.kind === "TOC" && endParagraph !== undefined && openFieldEndRun(endParagraph.element) !== null && !endsOpenField(endParagraph.element) && !keptPosition.has(endParagraph.topLevelId);
    const to = field.closed ? templateOrder.indexOf(endParagraph?.topLevelId ?? "") - (tailFree ? 1 : 0) : templateOrder.length - 1;
    if (from === -1 || to <= from) {
      continue;
    }
    const span = templateOrder.slice(from, to + 1);
    if (!span.some((id) => keptPosition.has(id))) {
      continue;
    }
    const first = keptPosition.get(span.at(0) ?? "");
    if (first === undefined || span.some((id, offset) => keptPosition.get(id) !== first + offset)) {
      return Result.err(refuse({
        code: "plan-invalid",
        message: `Template blocks ${span.at(0) ?? ""} to ${span.at(-1) ?? ""} hold one ${field.kind} field; keep all of them together and in order, or none.`,
        blockId: span.at(0) ?? ""
      }));
    }
  }
  const emptiedContents = new Map;
  const contentsTails = new Set;
  for (const { first, textKept, rest, tail } of freezeKinds.includes("TOC") ? [] : contentsWithEntries(template, keptTemplateIds)) {
    emptiedContents.set(first, textKept);
    if (tail !== null) {
      contentsTails.add(tail);
    }
    const gone = new Set(rest);
    for (let position = items.length - 1;position >= 0; position -= 1) {
      const item = items[position];
      if (item?.kind === "template" && gone.has(item.block)) {
        items.splice(position, 1);
      }
    }
    for (let position = keptTemplateBlocks.length - 1;position >= 0; position -= 1) {
      const block = keptTemplateBlocks[position];
      if (block !== undefined && gone.has(block)) {
        keptTemplateBlocks.splice(position, 1);
      }
    }
  }
  const omitted = new Map;
  for (const entry of plan.omit) {
    const block = sourceTopLevel(entry.blockId);
    if (Result.isError(block)) {
      return block;
    }
    if (placed.has(entry.blockId) || omitted.has(entry.blockId)) {
      return Result.err(refuse({
        code: "block-placed-twice",
        message: `Block ${entry.blockId} is both placed and omitted, or omitted twice.`,
        blockId: entry.blockId
      }));
    }
    if (entry.reason === "empty" && !isBlankBlock(block.value)) {
      return invalid(`Block ${entry.blockId} is omitted as empty and is not.`);
    }
    omitted.set(entry.blockId, entry.reason);
  }
  for (const block of source.story.topLevel) {
    const { id } = block.block;
    if (placed.has(id) || omitted.has(id)) {
      continue;
    }
    if (!isBlankBlock(block) || showsLabel(block)) {
      return Result.err(refuse({
        code: "block-unplaced",
        message: `Source block ${id} is neither placed nor omitted.`,
        blockId: id
      }));
    }
    omitted.set(id, "empty");
  }
  for (const [blockId] of [...referencesByBlock, ...highlightsByBlock]) {
    if (!byBlockId.has(blockId)) {
      return Result.err(refuse({
        code: referencesByBlock.has(blockId) ? "reference-span-invalid" : "highlight-span-invalid",
        message: `Block ${blockId} is not placed, so nothing can be marked in it.`,
        blockId
      }));
    }
  }
  const takenNames = new Set;
  const takenIds = bookmarkIdsOf(template.document.root);
  walkElements(template.document.root, (element) => {
    if (isW(element, "bookmarkStart")) {
      takenNames.add(wAttr(element, "name") ?? "");
    }
  });
  let nextBookmarkId = maxOf(takenIds, 0) + 1;
  const bookmarks = new Map;
  const resolvedReferences = [];
  for (const reference of references) {
    const paragraph = byBlockId.get(reference.blockId);
    const target = byBlockId.get(reference.targetBlockId);
    if (paragraph === undefined) {
      return invalid(`Block ${reference.blockId} is not placed.`);
    }
    if (target === undefined) {
      return Result.err(refuse({
        code: "reference-target-unplaced",
        message: `Reference target ${reference.targetBlockId} is not a placed paragraph.`,
        blockId: reference.blockId
      }));
    }
    if (paragraph === target && !SHOWS_NUMBER.test(reference.instruction)) {
      return Result.err(refuse({
        code: "reference-span-invalid",
        message: `A reference in ${reference.blockId} targets the paragraph it sits in.`,
        blockId: reference.blockId
      }));
    }
    let bookmark = bookmarks.get(target);
    if (bookmark === undefined) {
      bookmark = {
        id: nextBookmarkId,
        name: mintRefBookmarkName(`${source.manifest.sha256}:${target.parts.at(0)?.block.block.id ?? ""}`, takenNames)
      };
      nextBookmarkId += 1;
      bookmarks.set(target, bookmark);
    }
    const instruction = (reference.field === "PAGEREF" ? pagerefFieldInstruction : refFieldInstruction)(bookmark.name, reference.instruction);
    if (instruction === null) {
      return invalid(`A reference in ${reference.blockId} carries more than field switches.`);
    }
    const segment = paragraph.segments.find((candidate) => candidate.kind === "reference" && candidate.reference === reference);
    resolvedReferences.push({
      reference,
      paragraph,
      target,
      replacedText: segment?.kind === "reference" ? segment.replacedText : "",
      instruction
    });
  }
  for (const patch of patches) {
    const abstract = templateNumbering?.getAbstract(patch.abstractNumId);
    if (abstract === null || abstract === undefined || !abstract.levels.some(({ ilvl }) => ilvl === patch.ilvl)) {
      return Result.err(refuse({
        code: "numbering-unknown",
        message: `The template has no level ${patch.ilvl} in list definition ${patch.abstractNumId}.`
      }));
    }
  }
  const linkAnchors = new Map;
  if (plan.internalLinks === "keep") {
    const targets = bookmarkTargetsOf(source.story);
    for (const paragraph of new Set(byBlockId.values())) {
      for (const piece of segmentPieces(paragraph.segments)) {
        const anchor = piece.link?.kind === "anchor" ? piece.link.anchor : null;
        if (anchor === null || piece.origin !== "document" || linkAnchors.has(anchor)) {
          continue;
        }
        const targetBlockId = targets.get(anchor)?.blockId;
        const target = targetBlockId === undefined ? undefined : byBlockId.get(targetBlockId);
        if (target === undefined) {
          continue;
        }
        let bookmark = bookmarks.get(target);
        if (bookmark === undefined) {
          bookmark = {
            id: nextBookmarkId,
            name: mintRefBookmarkName(`${source.manifest.sha256}:${target.parts.at(0)?.block.block.id ?? ""}`, takenNames)
          };
          nextBookmarkId += 1;
          bookmarks.set(target, bookmark);
        }
        linkAnchors.set(anchor, bookmark.name);
      }
    }
  }
  return Result.ok({
    items,
    nestedSlots,
    emptied,
    byBlockId,
    omitted,
    mints: [...mints.values()],
    sourceLists: [...sourceLists.values()],
    bookmarks,
    linkAnchors,
    references: resolvedReferences,
    freezeKinds: new Set(freezeKinds),
    keptTemplateBlocks,
    emptiedContents,
    contentsTails
  });
};
export {
  fieldSeparatorRun,
  hyperlinkFieldLink,
  isBlankBlock,
  isManualLabel,
  markingColorsOf,
  openFieldEndRun,
  paragraphPieces,
  piecesContent,
  resolvePlan,
  segmentPieces,
  withCommentMarks,
  withPlanColors
};
