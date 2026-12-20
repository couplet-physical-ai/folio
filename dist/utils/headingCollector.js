// src/utils/headingCollector.ts
import {
  resolveHeadingLevel
} from "../docx/builtInStyles.js";
import { readOutlineLevelAttr } from "../prosemirror/outlineLevelAttr.js";
var POSITIONAL_HEADING_ID_PREFIX = "pos-";
var RUN_IN_TITLE_MARKS = new Set(["bold", "italic", "underline"]);
var runInTitleFormat = (child) => {
  const marks = child.marks.map(({ type }) => type.name).filter((name) => RUN_IN_TITLE_MARKS.has(name)).sort();
  return marks.length > 0 ? marks.join("+") : undefined;
};
var headingText = (paragraph) => {
  let text = "";
  let capture = { status: "searching" };
  for (let childIndex = 0;childIndex < paragraph.childCount; childIndex += 1) {
    const child = paragraph.child(childIndex);
    if (!child.isText) {
      if (capture.status === "collecting") {
        capture = { status: "complete", text: capture.text };
      }
      continue;
    }
    const childText = child.text || "";
    text += childText;
    const format = runInTitleFormat(child);
    if (capture.status === "searching" && format !== undefined) {
      capture = { status: "collecting", format, text: childText };
      continue;
    }
    if (capture.status !== "collecting") {
      continue;
    }
    capture = format === capture.format ? {
      status: "collecting",
      format: capture.format,
      text: capture.text + childText
    } : { status: "complete", text: capture.text };
  }
  const formattedText = capture.status === "searching" ? "" : capture.text.trim();
  return (formattedText || text).trim();
};
function collectHeadings(doc, styles) {
  const headings = [];
  const takenIds = new Set;
  doc.descendants((node, pos) => {
    if (node.type.name !== "paragraph") {
      return;
    }
    const level = resolveHeadingLevel({
      outlineLevel: readOutlineLevelAttr(node.attrs["outlineLevel"]),
      styleId: typeof node.attrs["styleId"] === "string" ? node.attrs["styleId"] : null
    }, styles);
    if (level === undefined) {
      return;
    }
    const text = headingText(node);
    if (!text.trim()) {
      return;
    }
    const paraId = node.attrs["paraId"];
    const id = typeof paraId === "string" && paraId !== "" && !takenIds.has(paraId) ? paraId : `${POSITIONAL_HEADING_ID_PREFIX}${String(pos)}`;
    takenIds.add(id);
    headings.push({ id, text: text.trim(), level, pmPos: pos });
  });
  return headings;
}
export {
  collectHeadings
};
