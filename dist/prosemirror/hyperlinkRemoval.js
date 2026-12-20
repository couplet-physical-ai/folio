// src/prosemirror/hyperlinkRemoval.ts
import { panic } from "better-result";
import { BUILT_IN_STYLE_NAME } from "../docx/builtInStyles.js";
import {
  getDocumentBuiltInStyles,
  getDocumentStyleResolver
} from "./plugins/documentStyles.js";
import {
  readAuthoredRunFormatting,
  reconcileRunFormattingMarks
} from "./runFormattingReconciliation.js";
import { paragraphRunStyleContextAt } from "./runStyleFormatting.js";
import {
  isSuggestionModeActive,
  makeRevisionInfo,
  suggestRangeDeletion
} from "./suggestionCommands.js";
var widenHyperlinkRemovalRange = ({
  doc,
  from,
  to
}) => {
  const outermostLinked = (position) => {
    const resolved = doc.resolve(position);
    for (let depth = 1;depth <= resolved.depth; depth += 1) {
      const node = resolved.node(depth);
      if (node.isInline && node.marks.some(({ type }) => type.name === "hyperlink"))
        return { from: resolved.before(depth), to: resolved.after(depth) };
    }
    return;
  };
  return {
    from: outermostLinked(from)?.from ?? from,
    to: outermostLinked(to)?.to ?? to
  };
};
var linkedRanges = (doc, from, to) => {
  const ranges = [];
  doc.nodesBetween(from, to, (node, position) => {
    if (!node.isInline || !node.marks.some(({ type }) => type.name === "hyperlink") || node.marks.some(({ type }) => type.name === "deletion")) {
      return true;
    }
    const start = Math.max(position, from);
    const end = Math.min(position + node.nodeSize, to);
    if (start >= end) {
      return true;
    }
    if (!node.isText && (start !== position || end !== position + node.nodeSize))
      panic("A widened removal range cut a linked inline element.");
    const piece = {
      from: start,
      to: end,
      node: node.isText ? node.cut(start - position, end - position) : node
    };
    const last = ranges.at(-1);
    if (last && last.to === start) {
      last.to = end;
      last.pieces.push(piece);
    } else {
      ranges.push({ from: start, to: end, pieces: [piece] });
    }
    return false;
  });
  return ranges;
};
var withoutHyperlinkStyle = (state, doc, piece) => {
  const styleResolver = getDocumentStyleResolver(state);
  const builtInStyles = getDocumentBuiltInStyles(state);
  const context = paragraphRunStyleContextAt({
    doc,
    pos: piece.from,
    styleResolver
  });
  const previousFormatting = readAuthoredRunFormatting({
    context,
    marks: piece.node.marks,
    styleResolver
  });
  const styleId = previousFormatting.styleId;
  const isHyperlinkStyle = styleId !== undefined && (builtInStyles.builtInNameOf(styleId) === BUILT_IN_STYLE_NAME.hyperlink || styleId === "Hyperlink");
  if (!isHyperlinkStyle) {
    return { marks: piece.node.marks, previousFormatting: null };
  }
  const { styleId: _removed, ...formatting } = previousFormatting;
  return {
    marks: reconcileRunFormattingMarks({
      authoredFormatting: formatting,
      context,
      node: piece.node,
      styleResolver
    }),
    previousFormatting
  };
};
var setInlineMarks = (tr, from, to, current, marks) => {
  for (const mark of current) {
    if (!mark.isInSet(marks)) {
      tr.removeMark(from, to, mark);
    }
  }
  for (const mark of marks) {
    if (!mark.isInSet(current)) {
      tr.addMark(from, to, mark);
    }
  }
};
var removeHyperlinkInRange = (state, tr, requestedFrom, requestedTo) => {
  const { from, to } = widenHyperlinkRemovalRange({
    doc: tr.doc,
    from: requestedFrom,
    to: requestedTo
  });
  const { schema } = state;
  const hyperlinkType = schema.marks["hyperlink"];
  if (!hyperlinkType) {
    return tr;
  }
  const insertionType = schema.marks["insertion"];
  const deletionType = schema.marks["deletion"];
  const propertyChangeType = schema.marks["runPropertyChange"];
  const tracked = isSuggestionModeActive(state) && insertionType !== undefined && deletionType !== undefined && propertyChangeType !== undefined;
  const revisionAttrs = () => {
    const revision = makeRevisionInfo(state);
    return revision ? { id: revision.id, author: revision.author, date: revision.date } : null;
  };
  const insertionInfo = tracked ? revisionAttrs() : null;
  const insertion = insertionType && insertionInfo ? insertionType.create({
    revisionId: insertionInfo.id,
    author: insertionInfo.author,
    date: insertionInfo.date
  }) : null;
  const propertyChange = (previousFormatting) => {
    const info = revisionAttrs();
    if (!propertyChangeType || !info) {
      return null;
    }
    const change = {
      type: "runPropertyChange",
      info,
      previousFormatting
    };
    return propertyChangeType.create({ changes: [change] });
  };
  const hasPendingPropertyChange = (marks) => marks.some(({ type }) => type === propertyChangeType);
  for (const range of linkedRanges(tr.doc, from, to).toReversed()) {
    const unlinked = range.pieces.map((piece) => ({
      piece,
      ...withoutHyperlinkStyle(state, tr.doc, piece)
    }));
    if (!insertion || !deletionType) {
      for (const { piece, marks } of unlinked) {
        setInlineMarks(tr, piece.from, piece.to, piece.node.marks, marks.filter(({ type }) => type !== hyperlinkType));
      }
      continue;
    }
    const plain = unlinked.map(({ piece, marks, previousFormatting }) => {
      const change = previousFormatting && !hasPendingPropertyChange(marks) ? propertyChange(previousFormatting) : null;
      const kept = marks.filter(({ type }) => type !== hyperlinkType && type !== insertionType && type !== deletionType);
      return piece.node.mark(insertion.addToSet(change ? change.addToSet(kept) : kept));
    });
    tr.insert(range.to, plain);
    for (const { piece, marks, previousFormatting } of unlinked.toReversed()) {
      const change = previousFormatting && !hasPendingPropertyChange(piece.node.marks) ? propertyChange(previousFormatting) : null;
      setInlineMarks(tr, piece.from, piece.to, piece.node.marks, change ? change.addToSet(marks) : marks);
    }
    suggestRangeDeletion({ state, tr, from: range.from, to: range.to });
  }
  return tr;
};
export {
  removeHyperlinkInRange,
  widenHyperlinkRemovalRange
};
