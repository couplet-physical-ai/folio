// src/docx/server/templatePlan/headerPageNumbers.ts
import { cloneElement } from "../../xmlParser.js";
import { wAttr, wName } from "./xml.js";
var INLINE_CONTAINERS = new Set([
  "hyperlink",
  "sdt",
  "sdtContent",
  "smartTag",
  "customXml",
  "ins",
  "dir",
  "bdo"
]);
var WRAPPERS = new Set([
  "sdt",
  "sdtContent",
  "customXml"
]);
var TABLE_PARTS = new Set(["tbl", "tr", "tc"]);
var BREAKS = new Set(["tab", "ptab", "br", "cr"]);
var SILENT = new Set([
  "rPr",
  "lastRenderedPageBreak",
  "bookmarkStart",
  "bookmarkEnd"
]);
var fieldCode = (instruction) => /^\s*(?<name>[A-Za-z]+)/u.exec(instruction)?.groups?.["name"]?.toUpperCase() ?? "";
var textOf = (element) => (element.elements ?? []).map((child) => child.type === "text" ? String(child.text ?? "") : "").join("");
var tokensOf = (paragraph) => {
  const tokens = [];
  const open = {
    field: null,
    depth: 0
  };
  const atom = (node) => {
    const name = wName(node);
    if (name === "fldChar") {
      const type = wAttr(node, "fldCharType");
      if (type === "begin") {
        if (open.depth === 0) {
          open.field = { instruction: "", nodes: [] };
        }
        open.depth += 1;
      }
      open.field?.nodes.push(node);
      if (type === "end" && open.depth > 0) {
        open.depth -= 1;
        if (open.depth === 0 && open.field !== null) {
          tokens.push({
            kind: "field",
            code: fieldCode(open.field.instruction),
            nodes: open.field.nodes
          });
          open.field = null;
        }
      }
      return;
    }
    if (open.field !== null) {
      if (name === "instrText" && open.depth === 1) {
        open.field.instruction += textOf(node);
      }
      open.field.nodes.push(node);
      return;
    }
    if (name !== null && SILENT.has(name)) {
      return;
    }
    if (name === "t") {
      tokens.push({ kind: "text", text: textOf(node), nodes: [node] });
    } else if (name !== null && BREAKS.has(name)) {
      tokens.push({ kind: "break", nodes: [node] });
    } else if (name === "noBreakHyphen" || name === "softHyphen") {
      tokens.push({ kind: "text", text: "-", nodes: [node] });
    } else {
      tokens.push({ kind: "other", nodes: [node] });
    }
  };
  const walk = (element) => {
    for (const child of element.elements ?? []) {
      if (child.type !== "element") {
        continue;
      }
      const name = wName(child);
      if (name === "r") {
        for (const node of child.elements ?? []) {
          if (node.type === "element") {
            atom(node);
          }
        }
      } else if (name === "fldSimple" && open.field === null) {
        tokens.push({
          kind: "field",
          code: fieldCode(wAttr(child, "instr") ?? ""),
          nodes: [child]
        });
      } else if (name !== null && INLINE_CONTAINERS.has(name)) {
        walk(child);
      }
    }
  };
  walk(paragraph);
  if (open.field !== null) {
    tokens.push({ kind: "other", nodes: open.field.nodes });
  }
  return tokens;
};
var PAGE = "\x01";
var TOTAL = "\x02";
var LABEL = String.raw`\p{L}[\p{L}.]{0,11}`;
var PHRASE = new RegExp(String.raw`^\s*(?:${LABEL}\s*)?[-–—(\[]?\s*${PAGE}\s*[-–—)\]]?\s*(?:(?:\p{L}{1,4}\.?|[/|])\s*(?:${TOTAL}|\d{1,4})\s*)?(?:\.?\s*${LABEL})?\s*$`, "u");
var patternOf = (tokens) => tokens.map((token) => {
  if (token.kind === "text") {
    return token.text;
  }
  if (token.kind === "field") {
    if (token.code === "PAGE") {
      return PAGE;
    }
    return token.code === "NUMPAGES" || token.code === "SECTIONPAGES" ? TOTAL : "\x03";
  }
  return "\x03";
}).join("");
var pageNumberNodes = (paragraph) => {
  const tokens = tokensOf(paragraph);
  const isPage = (token) => token.kind === "field" && token.code === "PAGE";
  if (!tokens.some(isPage)) {
    return null;
  }
  const removed = new Set;
  let segment = [];
  const close = () => {
    if (segment.some(isPage)) {
      const whole = PHRASE.test(patternOf(segment));
      for (const token of segment) {
        if (whole || isPage(token)) {
          removed.add(token);
        }
      }
    }
    segment = [];
  };
  for (const token of tokens) {
    if (token.kind === "break") {
      close();
    } else {
      segment.push(token);
    }
  }
  close();
  const left = tokens.filter((token) => !removed.has(token));
  const empty = left.every((token) => token.kind === "break" || token.kind === "text" && token.text.trim() === "");
  const nodes = new Set((empty ? tokens : [...removed]).flatMap((token) => token.nodes));
  return { nodes, empty };
};
var without = (element, nodes) => {
  const elements = [];
  for (const child of element.elements ?? []) {
    if (nodes.has(child)) {
      continue;
    }
    if (child.type !== "element") {
      elements.push(child);
      continue;
    }
    const kept = without(child, nodes);
    const run = wName(child) === "r";
    if (run && (child.elements ?? []).some((node) => nodes.has(node)) && !(kept.elements ?? []).some((node) => node.type === "element" && wName(node) !== "rPr")) {
      continue;
    }
    elements.push(kept);
  }
  return cloneElement(element, { elements });
};
var stripBlock = (block, droppable) => {
  const name = wName(block);
  if (name === "p") {
    const found = pageNumberNodes(block);
    if (found === null) {
      return { block, removed: 0 };
    }
    return {
      block: found.empty && droppable ? null : without(block, found.nodes),
      removed: 1
    };
  }
  const wrapper = name !== null && WRAPPERS.has(name);
  if (!wrapper && (name === null || !TABLE_PARTS.has(name))) {
    return { block, removed: 0 };
  }
  let removed = 0;
  const elements = [];
  for (const child of block.elements ?? []) {
    if (child.type !== "element") {
      elements.push(child);
      continue;
    }
    const stripped = stripBlock(child, wrapper && droppable && wName(child) !== "sdtPr");
    removed += stripped.removed;
    if (stripped.block !== null) {
      elements.push(stripped.block);
    }
  }
  if (removed === 0) {
    return { block, removed: 0 };
  }
  const holds = (element) => (wName(element) === "sdt" ? (element.elements ?? []).filter((child) => wName(child) === "sdtContent") : [element]).some((container) => (container.elements ?? []).some((child) => child.type === "element" && wName(child) !== "sdtEndPr"));
  const rebuilt = cloneElement(block, { elements });
  return {
    block: wrapper && droppable && !holds(rebuilt) ? null : rebuilt,
    removed
  };
};
var withoutPageNumbers = (blocks) => {
  let removed = 0;
  const kept = [];
  for (const block of blocks) {
    const stripped = stripBlock(block, true);
    removed += stripped.removed;
    if (stripped.block !== null) {
      kept.push(stripped.block);
    }
  }
  return { blocks: kept, removed };
};
export {
  withoutPageNumbers
};
