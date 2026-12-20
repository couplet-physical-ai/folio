// src/prosemirror/rebaseParagraphRunFormatting.ts
import { panic } from "better-result";
import { Mark } from "prosemirror-model";
import { sameRunStyleContext } from "./rebaseParagraphRuns.js";
import {
  expandRunFormattingCarrier
} from "./runFormattingInlineCarriers.js";
import { RUN_FORMATTING_MARK_NAMES } from "./runFormattingMarkNames.js";
import {
  readAuthoredRunFormatting,
  reconcileRunFormattingMarks
} from "./runFormattingReconciliation.js";
import {
  paragraphRunStyleContext
} from "./runStyleFormatting.js";
var paragraphAt = (tr, paragraphPosition) => {
  const paragraph = tr.doc.nodeAt(paragraphPosition);
  if (!paragraph || paragraph.type.name !== "paragraph") {
    return panic("Cannot rebase run formatting outside a paragraph", {
      nodeType: paragraph?.type.name,
      paragraphPosition
    });
  }
  return paragraph;
};
var rebaseParagraphRuns = ({
  previousContext,
  paragraphPosition,
  range,
  shouldRebase,
  styleResolver,
  tr
}) => {
  const paragraph = paragraphAt(tr, paragraphPosition);
  const nextContext = paragraphRunStyleContext(paragraph, styleResolver);
  if (sameRunStyleContext(previousContext, nextContext)) {
    return tr;
  }
  const changes = [];
  const collectRebasedRepresentation = ({
    node,
    position
  }) => {
    if (shouldRebase && !shouldRebase(node)) {
      return;
    }
    const authoredFormatting = readAuthoredRunFormatting({
      context: previousContext,
      marks: node.marks,
      styleResolver
    });
    const nextMarks = reconcileRunFormattingMarks({
      authoredFormatting,
      context: nextContext,
      node,
      styleResolver
    });
    if (Mark.sameSet(node.marks, nextMarks)) {
      return;
    }
    const start = paragraphPosition + 1;
    const from = node.isText && range ? Math.max(position, start + range.from) : position;
    const to = node.isText && range ? Math.min(position + node.nodeSize, start + range.to) : position + node.nodeSize;
    if (to <= from) {
      return;
    }
    changes.push({
      attrs: node.attrs,
      currentFormattingMarks: node.marks.filter(({ type }) => RUN_FORMATTING_MARK_NAMES.has(type.name)),
      from,
      isText: node.isText,
      marks: nextMarks,
      to
    });
  };
  const visit = (node, relativePosition) => {
    if (!node.isInline) {
      return true;
    }
    const carrier = expandRunFormattingCarrier(node, paragraphPosition + 1 + relativePosition);
    if (!carrier) {
      return !node.isAtom;
    }
    for (const representation of carrier.representations) {
      collectRebasedRepresentation(representation);
    }
    return false;
  };
  if (range === undefined) {
    paragraph.descendants(visit);
  } else {
    paragraph.nodesBetween(range.from, range.to, visit);
  }
  for (const {
    attrs,
    currentFormattingMarks,
    from,
    isText,
    marks,
    to
  } of changes) {
    if (!isText) {
      tr = tr.setNodeMarkup(from, undefined, attrs, marks);
      continue;
    }
    for (const mark of currentFormattingMarks) {
      tr = tr.removeMark(from, to, mark.type);
    }
    for (const mark of marks) {
      if (RUN_FORMATTING_MARK_NAMES.has(mark.type.name)) {
        tr = tr.addMark(from, to, mark);
      }
    }
  }
  return tr;
};
export {
  paragraphAt,
  rebaseParagraphRuns
};
