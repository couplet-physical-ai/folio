// src/prosemirror/commands/hyperlink.ts
import { normalizeUserUrl } from "../../utils/urlSecurity.js";
import { expectHyperlinkMarkAttrs } from "../attrs/index.js";
import { removeHyperlinkInRange } from "../hyperlinkRemoval.js";
var hyperlinkHref = (mark) => expectHyperlinkMarkAttrs(mark).href;
var normalizeHyperlinkInput = (rawHref) => {
  const trimmed = rawHref.trim();
  if (trimmed.startsWith("#")) {
    return trimmed;
  }
  return normalizeUserUrl(trimmed);
};
var collectHyperlinkRanges = (parent, parentStart, hlType, href) => {
  const ranges = [];
  let current = null;
  parent.forEach((node, offset) => {
    const nodeStart = parentStart + offset;
    const nodeEnd = nodeStart + node.nodeSize;
    const hasMatchingLink = node.isText ? node.marks.some((m) => m.type === hlType && hyperlinkHref(m) === href) : false;
    if (hasMatchingLink) {
      if (current) {
        current.end = nodeEnd;
      } else {
        current = { start: nodeStart, end: nodeEnd };
      }
    } else if (current) {
      ranges.push(current);
      current = null;
    }
  });
  if (current) {
    ranges.push(current);
  }
  return ranges;
};
var rangeAtCursor = (ranges, cursorPos) => ranges.find((range) => range.start <= cursorPos && cursorPos <= range.end);
var editHyperlinkAtCursor = (view, { displayText, href }) => {
  const hlType = view.state.schema.marks["hyperlink"];
  if (!hlType) {
    return false;
  }
  const { $from } = view.state.selection;
  const linkMark = $from.marks().find((m) => m.type === hlType);
  if (!linkMark) {
    return true;
  }
  const ranges = collectHyperlinkRanges($from.parent, $from.start(), hlType, hyperlinkHref(linkMark));
  const targetRange = rangeAtCursor(ranges, $from.pos);
  if (!targetRange) {
    return false;
  }
  const { tooltip } = expectHyperlinkMarkAttrs(linkMark);
  const newMark = hlType.create({
    href: normalizeHyperlinkInput(href),
    tooltip
  });
  const textNode = view.state.schema.text(displayText, [
    ...$from.marks().filter((m) => m.type !== hlType),
    newMark
  ]);
  const tr = view.state.tr.replaceWith(targetRange.start, targetRange.end, textNode);
  view.dispatch(tr.scrollIntoView());
  return true;
};
var removeHyperlinkAtCursor = (view, { popupHref }) => {
  const hlType = view.state.schema.marks["hyperlink"];
  if (!hlType) {
    return false;
  }
  const { $from } = view.state.selection;
  let linkMark = $from.marks().find((m) => m.type === hlType);
  if (!linkMark && $from.nodeAfter) {
    linkMark = $from.nodeAfter.marks.find((m) => m.type === hlType);
  }
  if (!linkMark && $from.nodeBefore) {
    linkMark = $from.nodeBefore.marks.find((m) => m.type === hlType);
  }
  if (!linkMark && popupHref !== undefined) {
    $from.parent.forEach((node) => {
      if (!linkMark && node.isText) {
        const found = node.marks.find((m) => m.type === hlType && hyperlinkHref(m) === popupHref);
        if (found) {
          linkMark = found;
        }
      }
    });
  }
  if (!linkMark) {
    return false;
  }
  const ranges = collectHyperlinkRanges($from.parent, $from.start(), hlType, hyperlinkHref(linkMark));
  const targetRange = rangeAtCursor(ranges, $from.pos);
  if (!targetRange) {
    return false;
  }
  const tr = removeHyperlinkInRange(view.state, view.state.tr, targetRange.start, targetRange.end);
  view.dispatch(tr.scrollIntoView());
  return true;
};
export {
  editHyperlinkAtCursor,
  removeHyperlinkAtCursor
};
