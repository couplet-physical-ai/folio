// src/markdown/internals.ts
import { createBuiltInStyleIndex } from "../docx/builtInStyles.js";
import { getCachedNumberingMap } from "../docx/numberingParser.js";
import { createListLabelCounter } from "../prosemirror/listLabels.js";
import {
  createStyleResolver,
  resolveStyleParagraphNumbering
} from "../prosemirror/styles/styleResolver.js";
import {
  createNoteReferenceNumbering,
  noteReferenceMarker
} from "../utils/noteReferenceLabels.js";
function newContext(opts = {}, styles, numberingDefinitions) {
  const resolver = createStyleResolver(styles);
  const numbering = new Map;
  return {
    paragraphNumbering: (styleId) => {
      if (!numbering.has(styleId))
        numbering.set(styleId, resolveStyleParagraphNumbering(resolver, styleId));
      return numbering.get(styleId);
    },
    builtInStyles: createBuiltInStyleIndex(styles?.styles ?? [], styles?.docDefaults),
    opts: {
      annotations: opts.annotations ?? "html",
      trackedChanges: opts.trackedChanges ?? "annotate",
      comments: opts.comments ?? "inline",
      hyperlinks: opts.hyperlinks ?? "inline",
      footnotes: opts.footnotes ?? "keep",
      imagePath: opts.imagePath
    },
    images: new Map,
    imagesByPath: new Map,
    warnings: [],
    footnoteRefs: [],
    noteNumbering: createNoteReferenceNumbering(),
    commentRefs: [],
    hyperlinkRefs: [],
    imageCounter: 0,
    nextListLabel: createListLabelCounter(numberingDefinitions ? getCachedNumberingMap(numberingDefinitions) : null),
    listIndentWidths: []
  };
}
function pushWarning(ctx, message) {
  if (!ctx.warnings.includes(message)) {
    ctx.warnings.push(message);
  }
}
function numberNoteReference(ctx, kind, refId) {
  const { displayNumber, first } = ctx.noteNumbering.next(kind, refId);
  const marker = noteReferenceMarker(kind, displayNumber);
  if (first) {
    ctx.footnoteRefs.push({ refId, marker, kind });
  }
  return marker;
}
export {
  newContext,
  numberNoteReference,
  pushWarning
};
