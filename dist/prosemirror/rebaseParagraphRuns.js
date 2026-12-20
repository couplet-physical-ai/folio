// src/prosemirror/rebaseParagraphRuns.ts
import { Mark } from "prosemirror-model";
import { recreateProseNodeWithParagraphPropertySource } from "../docx/paragraphPropertySource.js";
import { formattingEquals } from "../docx/runConsolidator.js";
import {
  applyMarksToRunFormattingRepresentation,
  selectRunFormattingCarrierRepresentations
} from "./runFormattingInlineCarriers.js";
import {
  readAuthoredRunFormatting,
  reconcileRunFormattingMarks
} from "./runFormattingReconciliation.js";
import {
  paragraphRunStyleContext
} from "./runStyleFormatting.js";
var sameRunStyleContext = (source, target) => formattingEquals(source.baseParagraphFormatting, target.baseParagraphFormatting) && formattingEquals(source.paragraphFormatting, target.paragraphFormatting);
var rebaseParagraphRuns = ({
  tr,
  position,
  previous,
  target,
  styleResolver,
  range,
  storedMarks: initialStoredMarks
}) => {
  const paragraph = tr.doc.nodeAt(position);
  if (!paragraph)
    return tr;
  const storedMarks = initialStoredMarks ?? tr.storedMarks ?? tr.selection.$from.marks();
  const sourceContext = paragraphRunStyleContext(previous, styleResolver);
  const targetContext = paragraphRunStyleContext(target ?? paragraph, styleResolver);
  const sameCascade = sameRunStyleContext(sourceContext, targetContext);
  const representations = sameCascade ? [] : selectRunFormattingCarrierRepresentations({
    doc: tr.doc,
    from: range?.from ?? position + 1,
    to: range?.to ?? position + paragraph.nodeSize - 1
  });
  for (const representation of representations) {
    const authoredFormatting = readAuthoredRunFormatting({
      context: sourceContext,
      marks: representation.node.marks,
      styleResolver
    });
    const marks = reconcileRunFormattingMarks({
      authoredFormatting,
      context: targetContext,
      node: representation.node,
      styleResolver
    });
    applyMarksToRunFormattingRepresentation({ tr, representation, marks });
  }
  if (target === undefined && range === undefined && tr.selection.empty && tr.selection.from > position && tr.selection.from < position + paragraph.nodeSize) {
    const node = paragraph.type.schema.text(" ", storedMarks);
    tr.setStoredMarks(sameCascade ? storedMarks : reconcileRunFormattingMarks({
      authoredFormatting: readAuthoredRunFormatting({
        context: sourceContext,
        marks: node.marks,
        styleResolver
      }),
      context: targetContext,
      node,
      styleResolver
    }));
  }
  return tr;
};
var rebaseParagraphRunContent = ({
  paragraph,
  target,
  position,
  styleResolver,
  onRebased
}) => {
  const sourceContext = paragraphRunStyleContext(paragraph, styleResolver);
  const targetContext = paragraphRunStyleContext(target, styleResolver);
  if (sameRunStyleContext(sourceContext, targetContext))
    return paragraph.content;
  const replacements = new Map;
  const representations = selectRunFormattingCarrierRepresentations({
    doc: paragraph,
    from: 0,
    to: paragraph.content.size
  });
  for (const representation of representations) {
    const marks = reconcileRunFormattingMarks({
      authoredFormatting: readAuthoredRunFormatting({
        context: sourceContext,
        marks: representation.node.marks,
        styleResolver
      }),
      context: targetContext,
      node: representation.node,
      styleResolver
    });
    if (Mark.sameSet(marks, representation.node.marks))
      continue;
    const rebased = representation.node.mark(marks);
    replacements.set(representation.node, rebased);
    onRebased({
      before: representation.node,
      after: rebased,
      position: position + 1 + representation.position
    });
  }
  if (replacements.size === 0)
    return paragraph.content;
  const rebuild = (node) => {
    const replacement = replacements.get(node) ?? node;
    if (node.isLeaf)
      return replacement;
    const children = [];
    let changed = false;
    replacement.forEach((child) => {
      const next = rebuild(child);
      children.push(next);
      changed ||= next !== child;
    });
    return changed ? recreateProseNodeWithParagraphPropertySource(replacement, {
      content: children
    }) : replacement;
  };
  return rebuild(paragraph).content;
};
export {
  rebaseParagraphRunContent,
  rebaseParagraphRuns,
  sameRunStyleContext
};
