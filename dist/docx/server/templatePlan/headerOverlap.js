// src/docx/server/templatePlan/headerOverlap.ts
import { getLocalName } from "../../xmlParser.js";
import { elementChildren, wAttr, wChild, wName } from "./xml.js";
var EMU_PER_TWIP = 635;
var LINE_HEIGHT = 152400;
var OVERLAP_SHARE = 0.2;
var twipsOf = (element, name) => {
  const value = Number.parseInt(wAttr(element, name) ?? "", 10);
  return Number.isFinite(value) ? value * EMU_PER_TWIP : null;
};
var pageGeometryOf = (sectPr) => {
  const size = wChild(sectPr, "pgSz");
  const margins = wChild(sectPr, "pgMar");
  const width = twipsOf(size, "w");
  const height = twipsOf(size, "h");
  if (width === null || height === null) {
    return null;
  }
  return {
    width,
    height,
    top: twipsOf(margins, "top") ?? 0,
    bottom: twipsOf(margins, "bottom") ?? 0,
    left: twipsOf(margins, "left") ?? 0,
    right: twipsOf(margins, "right") ?? 0,
    header: twipsOf(margins, "header") ?? 0
  };
};
var childNamed = (element, name) => elementChildren(element).find((child) => getLocalName(child.name ?? "") === name) ?? null;
var textOf = (element) => (element?.elements ?? []).map((child) => child.type === "text" ? String(child.text ?? "") : "").join("").trim();
var numberOf = (element) => {
  const value = Number.parseInt(textOf(element), 10);
  return Number.isFinite(value) ? value : null;
};
var attributeNumber = (element, name) => {
  const value = Number.parseInt(String(element?.attributes?.[name] ?? ""), 10);
  return Number.isFinite(value) ? value : null;
};
var placed = (position, area, size) => {
  const [start, end] = area;
  const offset = numberOf(childNamed(position, "posOffset"));
  if (offset !== null) {
    return start + offset;
  }
  switch (textOf(childNamed(position, "align"))) {
    case "right":
    case "bottom":
    case "outside":
      return end - size;
    case "center":
      return (start + end - size) / 2;
    default:
      return start;
  }
};
var horizontalArea = (from, page) => {
  switch (from) {
    case "page":
      return [0, page.width];
    case "leftMargin":
      return [0, page.left];
    case "rightMargin":
    case "outsideMargin":
      return [page.width - page.right, page.width];
    default:
      return [page.left, page.width - page.right];
  }
};
var verticalArea = (from, page, line) => {
  switch (from) {
    case "page":
      return [0, page.height];
    case "topMargin":
      return [0, page.top];
    case "bottomMargin":
      return [page.height - page.bottom, page.height];
    case "margin":
      return [page.top, page.height - page.bottom];
    default:
      return [line, line];
  }
};
var drawingsOf = (paragraph) => {
  const found = [];
  const stack = [...elementChildren(paragraph)];
  while (stack.length > 0) {
    const node = stack.pop();
    if (node === undefined) {
      continue;
    }
    if (wName(node) === "drawing") {
      found.push(...elementChildren(node));
      continue;
    }
    if (wName(node) === "txbxContent") {
      continue;
    }
    stack.push(...elementChildren(node));
  }
  return found;
};
var layParagraph = (paragraph, line, page) => {
  const alignment = wAttr(wChild(wChild(paragraph, "pPr"), "jc"), "val");
  const boxes = [];
  let height = LINE_HEIGHT;
  for (const drawing of drawingsOf(paragraph)) {
    const extent = childNamed(drawing, "extent");
    const cx = attributeNumber(extent, "cx");
    const cy = attributeNumber(extent, "cy");
    if (cx === null || cy === null || cx <= 0 || cy <= 0) {
      continue;
    }
    const kind = getLocalName(drawing.name ?? "");
    if (kind === "inline") {
      const [start, end] = horizontalArea("margin", page);
      let x0 = start;
      if (alignment === "center") {
        x0 = (start + end - cx) / 2;
      } else if (alignment === "right" || alignment === "end") {
        x0 = end - cx;
      }
      boxes.push({ x0, y0: line, x1: x0 + cx, y1: line + cy });
      height = Math.max(height, cy);
    } else if (kind === "anchor") {
      const horizontal = childNamed(drawing, "positionH");
      const vertical = childNamed(drawing, "positionV");
      const x0 = placed(horizontal, horizontalArea(String(horizontal?.attributes?.["relativeFrom"] ?? ""), page), cx);
      const y0 = placed(vertical, verticalArea(String(vertical?.attributes?.["relativeFrom"] ?? ""), page, line), cy);
      boxes.push({ x0, y0, x1: x0 + cx, y1: y0 + cy });
    }
  }
  return { boxes, height };
};
var paragraphsOf = (blocks) => {
  const out = [];
  const visit = (element) => {
    if (wName(element) === "p") {
      out.push(element);
      return;
    }
    for (const child of elementChildren(element)) {
      visit(child);
    }
  };
  for (const block of blocks) {
    visit(block);
  }
  return out;
};
var lay = (blocks, line, page) => {
  const boxes = [];
  let next = line;
  for (const paragraph of paragraphsOf(blocks)) {
    const laid = layParagraph(paragraph, next, page);
    boxes.push(...laid.boxes);
    next += laid.height;
  }
  return { boxes, next };
};
var area = ({ x0, y0, x1, y1 }) => Math.max(0, x1 - x0) * Math.max(0, y1 - y0);
var covers = (a, b) => {
  const shared = area({
    x0: Math.max(a.x0, b.x0),
    y0: Math.max(a.y0, b.y0),
    x1: Math.min(a.x1, b.x1),
    y1: Math.min(a.y1, b.y1)
  });
  return shared > OVERLAP_SHARE * Math.min(area(a), area(b));
};
var picturesOverlap = (templateBlocks, sourceBlocks, page) => {
  const template = lay(templateBlocks, page.header, page);
  const source = lay(sourceBlocks, template.next, page);
  return source.boxes.some((box) => template.boxes.some((own) => covers(box, own)));
};
export {
  pageGeometryOf,
  picturesOverlap
};
