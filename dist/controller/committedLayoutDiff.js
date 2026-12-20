// src/controller/committedLayoutDiff.ts
import {
  templatePreviewDirtyRange
} from "../layout-bridge/convert/templatePreviewFlow.js";
var FULL = { type: "full" };
var diffDocuments = (before, after) => {
  const start = before.content.findDiffStart(after.content);
  if (start === null) {
    return null;
  }
  const end = before.content.findDiffEnd(after.content);
  if (end === null) {
    return null;
  }
  const overlap = start - Math.min(end.a, end.b);
  return overlap > 0 ? { start, endBefore: end.a + overlap, endAfter: end.b + overlap } : { start, endBefore: end.a, endAfter: end.b };
};
var mapRangeThroughDiff = (range, diff) => {
  const shift = diff.endAfter - diff.endBefore;
  const mapPosition = (pos, insideChange) => {
    if (pos < diff.start) {
      return pos;
    }
    if (pos >= diff.endBefore) {
      return pos + shift;
    }
    return insideChange;
  };
  return {
    ...range,
    from: mapPosition(range.from, diff.start),
    to: mapPosition(range.to, diff.endAfter)
  };
};
var mapPreviewThroughDiff = (preview, diff) => ({
  entries: preview.entries.map((entry) => mapRangeThroughDiff(entry, diff)),
  hidden: preview.hidden.map((range) => mapRangeThroughDiff(range, diff))
});
var unionRanges = (first, second) => {
  if (!first) {
    return second;
  }
  if (!second) {
    return first;
  }
  return {
    from: Math.min(first.from, second.from),
    to: Math.max(first.to, second.to)
  };
};
var diffAgainstCommittedLayout = (committed, next) => {
  if (committed.preview.mode !== next.preview.mode) {
    return FULL;
  }
  if (!committed.doc.sameMarkup(next.doc)) {
    return FULL;
  }
  const docDiff = diffDocuments(committed.doc, next.doc);
  let range = docDiff ? { from: docDiff.start, to: docDiff.endAfter } : null;
  const previewChanged = committed.preview.entries !== next.preview.entries || committed.preview.hidden !== next.preview.hidden;
  if (previewChanged) {
    const previousPreview = docDiff ? mapPreviewThroughDiff(committed.preview, docDiff) : committed.preview;
    range = unionRanges(range, templatePreviewDirtyRange(previousPreview, next.preview));
  }
  return range ? { type: "range", range } : FULL;
};
export {
  diffAgainstCommittedLayout
};
