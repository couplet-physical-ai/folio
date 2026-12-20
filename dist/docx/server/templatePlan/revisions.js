// src/docx/server/templatePlan/revisions.ts
import { Result } from "better-result";
import { readDocxZip } from "@stll/docx-core/zip";
import { loadPackage } from "./package.js";
import { TemplatePlanError } from "./types.js";
import {
  elementChildren,
  escapeXmlAttribute,
  innerRangeOf,
  rangeOf,
  readRawPart,
  spliceXml,
  wAttr,
  wChild,
  wName
} from "./xml.js";
var INSERTED = new Set(["ins", "moveTo"]);
var DELETED = new Set(["del", "moveFrom"]);
var MOVE_MARKS = new Set([
  "moveFromRangeStart",
  "moveFromRangeEnd",
  "moveToRangeStart",
  "moveToRangeEnd"
]);
var PROPERTY_CHANGES = new Map([
  ["rPrChange", "rPr"],
  ["pPrChange", "pPr"],
  ["sectPrChange", "sectPr"],
  ["tblPrChange", "tblPr"],
  ["tblGridChange", "tblGrid"],
  ["tblPrExChange", "tblPrEx"],
  ["trPrChange", "trPr"],
  ["tcPrChange", "tcPr"]
]);
var CELL_MARKS = new Set(["cellIns", "cellDel", "cellMerge"]);
var PARAGRAPH_OWN = new Set(["rPr", "sectPr"]);
var SECTION_OWN = new Set(["headerReference", "footerReference"]);
var OWN_PROPERTIES = new Map([
  ["pPr", PARAGRAPH_OWN],
  ["sectPr", SECTION_OWN]
]);
var RANGE_MARKS = new Set([
  "bookmarkStart",
  "bookmarkEnd",
  "commentRangeStart",
  "commentRangeEnd",
  "permStart",
  "permEnd"
]);
var REVISION_NAMES = [
  ...INSERTED,
  ...DELETED,
  ...MOVE_MARKS,
  ...PROPERTY_CHANGES.keys(),
  ...CELL_MARKS,
  "numberingChange",
  "delText",
  "delInstrText"
];
var newTally = () => ({
  insertions: 0,
  deletions: 0,
  moves: 0,
  paragraphMarks: 0,
  tableRows: 0,
  formattingChanges: 0,
  authors: new Set,
  first: null,
  last: null
});
var tallyPart = (root, tally) => {
  const stack = [root];
  for (let element = stack.pop();element !== undefined; element = stack.pop()) {
    const name = wName(element);
    let counted = true;
    if (name === "ins") {
      tally.insertions += 1;
    } else if (name === "del") {
      tally.deletions += 1;
    } else if (name === "moveFrom" || name === "moveTo") {
      tally.moves += 1;
    } else if (name !== null && (PROPERTY_CHANGES.has(name) || CELL_MARKS.has(name) || name === "numberingChange")) {
      tally.formattingChanges += 1;
    } else {
      counted = false;
    }
    if (counted) {
      const author = wAttr(element, "author");
      const date = wAttr(element, "date");
      if (author !== null && author !== "") {
        tally.authors.add(author);
      }
      if (date !== null && date !== "") {
        tally.first = tally.first === null || date < tally.first ? date : tally.first;
        tally.last = tally.last === null || date > tally.last ? date : tally.last;
      }
    }
    stack.push(...elementChildren(element));
  }
};
var mayHoldRevision = (text) => REVISION_NAMES.some((name) => text.includes(`:${name}`));
var sourceOf = (walk, element) => {
  const range = rangeOf(element);
  if (range === null) {
    walk.sound = false;
    return "";
  }
  return walk.xml.slice(range.start, range.end);
};
var rangeMarksIn = (walk, element) => {
  let marks = "";
  const stack = [...elementChildren(element)].toReversed();
  for (let next = stack.pop();next !== undefined; next = stack.pop()) {
    if (RANGE_MARKS.has(wName(next) ?? "")) {
      marks += sourceOf(walk, next);
    } else {
      stack.push(...elementChildren(next).toReversed());
    }
  }
  return marks;
};
var keeps = (walk, name) => INSERTED.has(name) ? walk.view === "accept" : walk.view === "reject";
var asLiveText = (xml) => xml.replaceAll(/<(\/?)([A-Za-z0-9]+:)delText\b/gu, "<$1$2t").replaceAll(/<(\/?)([A-Za-z0-9]+:)delInstrText\b/gu, "<$1$2instrText");
var losesMark = (walk, paragraph) => {
  const mark = wChild(wChild(paragraph, "pPr"), "rPr");
  const removed = walk.view === "accept" ? ["del", "moveFrom"] : ["ins", "moveTo"];
  return removed.some((name) => wChild(mark, name) !== null);
};
var losesRow = (walk, row) => {
  const properties = wChild(row, "trPr");
  return wChild(properties, walk.view === "accept" ? "del" : "ins") !== null;
};
var losesCell = (walk, cell) => wChild(wChild(cell, "tcPr"), walk.view === "accept" ? "cellDel" : "cellIns") !== null;
var resolveChildren = (walk, container) => {
  const inner = innerRangeOf(walk.xml, container);
  if (inner === null) {
    return "";
  }
  const pieces = [];
  let cursor = inner.start;
  const visit = (element) => {
    const range = rangeOf(element);
    if (range === null) {
      walk.sound = false;
      return;
    }
    pieces.push(walk.xml.slice(cursor, range.start));
    cursor = range.end;
    const name = wName(element);
    if (name !== null && (INSERTED.has(name) || DELETED.has(name))) {
      if (keeps(walk, name)) {
        const kept = resolveChildren(walk, element);
        pieces.push(DELETED.has(name) ? asLiveText(kept) : kept);
      } else {
        pieces.push(rangeMarksIn(walk, element));
      }
      return;
    }
    if (name !== null && MOVE_MARKS.has(name)) {
      return;
    }
    if (name === "numberingChange" || name !== null && CELL_MARKS.has(name)) {
      return;
    }
    if (name !== null && PROPERTY_CHANGES.has(name)) {
      return;
    }
    if (name === "tr" && losesRow(walk, element)) {
      walk.tally.tableRows += 1;
      pieces.push(rangeMarksIn(walk, element));
      return;
    }
    if (name === "tc" && losesCell(walk, element)) {
      pieces.push(rangeMarksIn(walk, element));
      return;
    }
    if (name === "p") {
      pieces.push({
        xml: resolveElement(walk, element),
        paragraph: element,
        carried: losesMark(walk, element)
      });
      return;
    }
    pieces.push(resolveElement(walk, element));
  };
  for (const child of elementChildren(container)) {
    visit(child);
  }
  pieces.push(walk.xml.slice(cursor, inner.end));
  return joinParagraphs(walk, pieces);
};
var contentOf = (paragraphXml) => {
  const open = paragraphXml.indexOf(">") + 1;
  const close = paragraphXml.lastIndexOf("</");
  if (paragraphXml.endsWith("/>") || close < open) {
    return "";
  }
  const body = paragraphXml.slice(open, close);
  const properties = /^\s*<([A-Za-z0-9]+:)?pPr\b/u.exec(body);
  if (properties === null) {
    return body;
  }
  if (/^\s*<([A-Za-z0-9]+:)?pPr\b[^>]*\/>/u.test(body)) {
    return body.slice(body.indexOf("/>") + 2);
  }
  const end = /<\/([A-Za-z0-9]+:)?pPr>/u.exec(body);
  return end === null ? body : body.slice(end.index + end[0].length);
};
var withLeadingContent = (paragraphXml, content) => {
  if (content === "") {
    return paragraphXml;
  }
  if (paragraphXml.endsWith("/>")) {
    const name = /^<([^\s/>]+)/u.exec(paragraphXml)?.[1] ?? "w:p";
    return `${paragraphXml.slice(0, -2)}>${content}</${name}>`;
  }
  const open = paragraphXml.indexOf(">") + 1;
  const body = paragraphXml.slice(open);
  const selfClosed = /^\s*<([A-Za-z0-9]+:)?pPr\b[^>]*\/>/u.exec(body);
  if (selfClosed !== null) {
    const at = open + selfClosed[0].length;
    return `${paragraphXml.slice(0, at)}${content}${paragraphXml.slice(at)}`;
  }
  if (/^\s*<([A-Za-z0-9]+:)?pPr\b/u.test(body)) {
    const end = /<\/([A-Za-z0-9]+:)?pPr>/u.exec(body);
    if (end !== null) {
      const at = open + end.index + end[0].length;
      return `${paragraphXml.slice(0, at)}${content}${paragraphXml.slice(at)}`;
    }
  }
  return `${paragraphXml.slice(0, open)}${content}${body}`;
};
var joinParagraphs = (walk, pieces) => {
  let out = "";
  let carried = "";
  let held = null;
  const flush = () => {
    if (held !== null) {
      out += withLeadingContent(held, carried);
      carried = "";
      held = null;
    }
  };
  for (const piece of pieces) {
    if (typeof piece === "string") {
      out += piece;
      continue;
    }
    if (piece.paragraph === null) {
      flush();
      out += piece.xml;
      continue;
    }
    if (piece.carried) {
      walk.tally.paragraphMarks += 1;
      if (held !== null) {
        carried += contentOf(held);
      }
      held = piece.xml;
      continue;
    }
    if (held !== null) {
      carried += contentOf(held);
      held = null;
    }
    out += withLeadingContent(piece.xml, carried);
    carried = "";
  }
  flush();
  return out;
};
var restoredProperties = (walk, properties, name) => {
  const changeName = [...PROPERTY_CHANGES].find(([, owner]) => owner === name)?.[0];
  const change = changeName === undefined ? null : wChild(properties, changeName);
  if (change === null || walk.view !== "reject") {
    return null;
  }
  const recorded = wChild(change, name);
  const outer = rangeOf(properties);
  const inner = innerRangeOf(walk.xml, properties);
  if (outer === null || inner === null) {
    return null;
  }
  const recordedInner = recorded === null ? null : innerRangeOf(walk.xml, recorded);
  const old = recordedInner === null ? "" : walk.xml.slice(recordedInner.start, recordedInner.end);
  const own = OWN_PROPERTIES.get(name) ?? null;
  const kept = own === null ? "" : elementChildren(properties).filter((child) => own.has(wName(child) ?? "")).map((child) => resolveElement(walk, child)).join("");
  const head = walk.xml.slice(outer.start, inner.start);
  const tail = walk.xml.slice(inner.end, outer.end);
  return name === "sectPr" ? `${head}${kept}${old}${tail}` : `${head}${old}${kept}${tail}`;
};
var resolveElement = (walk, element) => {
  const source = sourceOf(walk, element);
  if (!mayHoldRevision(source)) {
    return source;
  }
  const name = wName(element);
  if (name !== null && [...PROPERTY_CHANGES.values()].includes(name)) {
    const restored = restoredProperties(walk, element, name);
    if (restored !== null) {
      return restored;
    }
  }
  const outer = rangeOf(element);
  const inner = innerRangeOf(walk.xml, element);
  if (outer === null) {
    walk.sound = false;
    return source;
  }
  if (inner === null) {
    return source;
  }
  const content = resolveChildren(walk, element);
  const head = walk.xml.slice(outer.start, inner.start);
  const tail = walk.xml.slice(inner.end, outer.end);
  return `${head}${content}${tail}`;
};
var summaryOf = (tally) => ({
  insertions: tally.insertions,
  deletions: tally.deletions,
  moves: tally.moves,
  paragraphMarks: tally.paragraphMarks,
  tableRows: tally.tableRows,
  formattingChanges: tally.formattingChanges,
  authors: [...tally.authors].toSorted(),
  first: tally.first,
  last: tally.last
});
var DELETED_PARAGRAPH_MARK = "";
var KEPT_DELETED_ROW_NAMESPACE = "urn:stll:folio:kept-deleted-row";
var KEPT_DELETED_ROW = "keptDeletedRow";
var keptDeletedRowOf = (element) => element.namespaceUri === KEPT_DELETED_ROW_NAMESPACE ? elementChildren(element).find((child) => wName(child) === "tr") ?? null : null;
var deletedRowMarkOf = (row) => wChild(wChild(row, "trPr"), "del");
var insertedRowMarkOf = (row) => wChild(wChild(row, "trPr"), "ins");
var rowTextOf = (row) => {
  const paragraphText = (paragraph) => {
    let text = "";
    const stack = [...elementChildren(paragraph)].toReversed();
    for (let next = stack.pop();next !== undefined; next = stack.pop()) {
      const name = wName(next);
      if (name === "t" || name === "delText") {
        text += (next.elements ?? []).map((node) => node.type === "text" ? String(node.text ?? "") : "").join("");
      } else {
        stack.push(...elementChildren(next).toReversed());
      }
    }
    return text;
  };
  const cellText = (cell) => {
    const lines = [];
    const stack = [...elementChildren(cell)].toReversed();
    for (let next = stack.pop();next !== undefined; next = stack.pop()) {
      if (wName(next) === "p") {
        lines.push(paragraphText(next));
      } else {
        stack.push(...elementChildren(next).toReversed());
      }
    }
    return lines.join(`
`);
  };
  const cells = [];
  const stack = [...elementChildren(row)].toReversed();
  for (let next = stack.pop();next !== undefined; next = stack.pop()) {
    if (wName(next) === "tc") {
      cells.push(cellText(next));
    } else if (wName(next) !== "trPr") {
      stack.push(...elementChildren(next).toReversed());
    }
  }
  return cells.join("\t");
};
var tableRowRevisions = (table) => {
  const out = [];
  let rows = 0;
  const by = (mark) => `${wAttr(mark, "author") ?? ""}:${wAttr(mark, "date") ?? ""}`;
  const visit = (container) => {
    for (const child of elementChildren(container)) {
      const deleted = keptDeletedRowOf(child);
      if (deleted !== null) {
        out.push(`${String(rows)}:del:${by(deletedRowMarkOf(deleted))}:${rowTextOf(deleted)}`);
      } else if (wName(child) === "tr") {
        const inserted = insertedRowMarkOf(child);
        if (inserted !== null) {
          out.push(`${String(rows)}:ins:${by(inserted)}`);
        }
        rows += 1;
      } else if (wName(child) === "sdt") {
        const content = wChild(child, "sdtContent");
        if (content !== null) {
          visit(content);
        }
      } else if (wName(child) === "customXml") {
        visit(child);
      }
    }
  };
  visit(table);
  return out;
};
var deletedMarkOf = (paragraph) => wChild(wChild(wChild(paragraph, "pPr"), "rPr"), "del");
var mayHoldDeletedMark = (xml) => /<[A-Za-z0-9]+:del\b[^>]*(?:\/>|><\/)/u.test(xml);
var declaresNamespace = (source) => /^<[^>]*\sxmlns[:=]/u.test(source);
var markDeletionXml = (paragraph, mark) => {
  const prefix = (paragraph.name ?? "w:p").split(":").at(0) ?? "w";
  const attribute = (name) => {
    const value = wAttr(mark, name);
    return value === null ? "" : ` ${prefix}:${name}="${escapeXmlAttribute(value)}"`;
  };
  return `<${prefix}:del ${prefix}:id="0"${attribute("author")}${attribute("date")}><${prefix}:r><${prefix}:delText>${DELETED_PARAGRAPH_MARK}</${prefix}:delText></${prefix}:r></${prefix}:del>`;
};
var joinChildren = (walk, container) => {
  const inner = innerRangeOf(walk.xml, container);
  if (inner === null) {
    return "";
  }
  let out = "";
  let cursor = inner.start;
  let held = null;
  const release = () => {
    if (held !== null) {
      out += held.xml;
      held = null;
    }
  };
  for (const child of elementChildren(container)) {
    const range = rangeOf(child);
    if (range === null) {
      walk.sound = false;
      return "";
    }
    const between = walk.xml.slice(cursor, range.start);
    cursor = range.end;
    const source = walk.xml.slice(range.start, range.end);
    if (wName(child) === "tr" && deletedRowMarkOf(child) !== null) {
      release();
      out += `${between}<kept:${KEPT_DELETED_ROW} xmlns:kept="${KEPT_DELETED_ROW_NAMESPACE}">${source}</kept:${KEPT_DELETED_ROW}>`;
      continue;
    }
    if (wName(child) !== "p") {
      release();
      out += between + joinElement(walk, child, source);
      continue;
    }
    const carried = held === null ? "" : held.content;
    const joined = withLeadingContent(source, carried);
    const mark = declaresNamespace(source) ? null : deletedMarkOf(child);
    if (mark === null) {
      out += between + joined;
      held = null;
      continue;
    }
    held = {
      xml: between + joined,
      content: contentOf(joined) + markDeletionXml(child, mark)
    };
  }
  release();
  return out + walk.xml.slice(cursor, inner.end);
};
var joinElement = (walk, element, source) => {
  const outer = rangeOf(element);
  const inner = innerRangeOf(walk.xml, element);
  if (!mayHoldDeletedMark(source) || outer === null || inner === null) {
    return source;
  }
  return `${walk.xml.slice(outer.start, inner.start)}${joinChildren(walk, element)}${walk.xml.slice(inner.end, outer.end)}`;
};
var joinDeletedMarksInPart = (path, xml) => {
  if (!mayHoldDeletedMark(xml)) {
    return xml;
  }
  const part = readRawPart(path, xml);
  const outer = part === null ? null : rangeOf(part.root);
  if (part === null || outer === null) {
    return null;
  }
  const walk = { xml, sound: true };
  const joined = joinElement(walk, part.root, xml.slice(outer.start, outer.end));
  return walk.sound ? spliceXml(xml, [{ ...outer, newXml: joined }]) : null;
};
var withDeletedMarksJoined = async (docx) => {
  const loaded = await loadPackage(docx);
  if (loaded.isErr()) {
    return Result.err(loaded.error);
  }
  const pkg = loaded.value;
  const paths = [
    pkg.documentPath,
    pkg.partPath("footnotes"),
    pkg.partPath("endnotes")
  ].filter((path) => path !== null);
  const rewritten = new Map;
  for (const path of paths) {
    const xml = path === pkg.documentPath ? pkg.documentXml : await pkg.readText(path);
    if (xml === null) {
      continue;
    }
    const joined = joinDeletedMarksInPart(path, xml);
    if (joined === null) {
      return Result.err(new TemplatePlanError({
        code: "xml-unreadable",
        message: `The deleted paragraph marks of ${path} could not be read.`
      }));
    }
    if (joined !== xml) {
      rewritten.set(path, joined);
    }
  }
  if (rewritten.size === 0) {
    return Result.ok(docx);
  }
  return await Result.tryPromise({
    try: async () => {
      const zip = await readDocxZip(docx);
      for (const [path, content] of rewritten) {
        const current = zip.entry(path);
        zip.set(path, content, current === undefined ? {} : { modified: current.modified });
      }
      return await zip.generate();
    },
    catch: (cause) => new TemplatePlanError({
      code: "archive-unreadable",
      message: "The package could not be rewritten with its marks joined.",
      cause
    })
  });
};
var REVISION_WRAPPERS = new Set(["ins", "del", "moveFrom", "moveTo"]);
var countObstacles = (root, into) => {
  const visit = (element, parent, grandparent) => {
    const name = wName(element);
    if (name !== null && REVISION_WRAPPERS.has(name)) {
      if (parent === "rPr" && grandparent === "pPr") {
        into.paragraphMarks += 1;
        into.moves += name === "moveFrom" || name === "moveTo" ? 1 : 0;
      } else if (parent === "trPr") {
        into.tableRows += 1;
      } else if (name === "moveFrom" || name === "moveTo") {
        into.moves += 1;
      }
    } else if (name !== null && CELL_MARKS.has(name)) {
      into.tableCells += 1;
    }
    for (const child of elementChildren(element)) {
      visit(child, name, parent);
    }
  };
  visit(root, null, null);
};
var keptRevisionObstacles = async (docx) => {
  const loaded = await loadPackage(docx);
  if (loaded.isErr()) {
    return Result.err(loaded.error);
  }
  const pkg = loaded.value;
  const tally = newTally();
  const obstacles = {
    paragraphMarks: 0,
    tableRows: 0,
    tableCells: 0,
    moves: 0
  };
  const paths = [
    pkg.documentPath,
    pkg.partPath("footnotes"),
    pkg.partPath("endnotes")
  ].filter((path) => path !== null);
  for (const path of paths) {
    const xml = path === pkg.documentPath ? pkg.documentXml : await pkg.readText(path);
    if (xml === null || !mayHoldRevision(xml)) {
      continue;
    }
    const part = readRawPart(path, xml);
    if (part !== null) {
      tallyPart(part.root, tally);
      countObstacles(part.root, obstacles);
    }
  }
  return Result.ok({
    tracked: {
      ...summaryOf(tally),
      paragraphMarks: obstacles.paragraphMarks,
      tableRows: obstacles.tableRows
    },
    obstacles
  });
};
var resolvePartRevisions = (path, xml, view) => {
  const part = readRawPart(path, xml);
  if (part === null) {
    return null;
  }
  const walk = { xml, view, tally: newTally(), sound: true };
  const outer = rangeOf(part.root);
  if (outer === null) {
    return null;
  }
  tallyPart(part.root, walk.tally);
  const resolved = resolveElement(walk, part.root);
  if (!walk.sound) {
    return null;
  }
  const rewritten = spliceXml(xml, [{ ...outer, newXml: resolved }]);
  return rewritten === null ? null : { xml: rewritten, tally: walk.tally };
};
var mergeTallies = (tallies) => {
  const total = newTally();
  for (const tally of tallies) {
    total.insertions += tally.insertions;
    total.deletions += tally.deletions;
    total.moves += tally.moves;
    total.paragraphMarks += tally.paragraphMarks;
    total.tableRows += tally.tableRows;
    total.formattingChanges += tally.formattingChanges;
    for (const author of tally.authors) {
      total.authors.add(author);
    }
    for (const date of [tally.first, tally.last]) {
      if (date !== null) {
        total.first = total.first === null || date < total.first ? date : total.first;
        total.last = total.last === null || date > total.last ? date : total.last;
      }
    }
  }
  return total;
};
var resolveTrackedChanges = async (docx, view) => {
  const loaded = await loadPackage(docx);
  if (loaded.isErr()) {
    return Result.err(loaded.error);
  }
  const pkg = loaded.value;
  const paths = [
    pkg.documentPath,
    pkg.partPath("footnotes"),
    pkg.partPath("endnotes")
  ].filter((path) => path !== null);
  const rewritten = new Map;
  const tallies = [];
  for (const path of paths) {
    const xml = path === pkg.documentPath ? pkg.documentXml : await pkg.readText(path);
    if (xml === null || !mayHoldRevision(xml)) {
      continue;
    }
    const resolved = resolvePartRevisions(path, xml, view);
    if (resolved === null) {
      return Result.err(new TemplatePlanError({
        code: "xml-unreadable",
        message: `The tracked changes of ${path} could not be resolved.`
      }));
    }
    tallies.push(resolved.tally);
    if (resolved.xml !== xml) {
      rewritten.set(path, resolved.xml);
    }
  }
  const resolved = summaryOf(mergeTallies(tallies));
  if (rewritten.size === 0) {
    return Result.ok({ docx, resolved });
  }
  return await Result.tryPromise({
    try: async () => {
      const zip = await readDocxZip(docx);
      for (const [path, content] of rewritten) {
        const current = zip.entry(path);
        zip.set(path, content, current === undefined ? {} : { modified: current.modified });
      }
      return { docx: await zip.generate(), resolved };
    },
    catch: (cause) => new TemplatePlanError({
      code: "archive-unreadable",
      message: "The package could not be rewritten without its tracked changes.",
      cause
    })
  });
};
export {
  DELETED_PARAGRAPH_MARK,
  KEPT_DELETED_ROW_NAMESPACE,
  deletedRowMarkOf,
  insertedRowMarkOf,
  joinDeletedMarksInPart,
  keptDeletedRowOf,
  keptRevisionObstacles,
  resolvePartRevisions,
  resolveTrackedChanges,
  rowTextOf,
  tableRowRevisions,
  withDeletedMarksJoined
};
