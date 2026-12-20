// src/prosemirror/paragraphPropertyCarry.ts
import { panic } from "better-result";
import { expectParagraphAttrs } from "./attrs/index.js";
import { joinedParagraphPosition } from "./commands/paragraphBookmarkJoin.js";
import {
  hasSerializableParagraphPropertyChange,
  paragraphPropertiesSnapshot
} from "./commands/propertyChangeScope.js";
import { resolveParagraphChangeAttrs } from "./commands/resolveParagraphProperties.js";
import { rebaseParagraphRuns } from "./rebaseParagraphRunFormatting.js";
import {
  paragraphRunStyleContext
} from "./runStyleFormatting.js";
var paragraphPropertySnapshotsDiffer = (left, right) => JSON.stringify(left) !== JSON.stringify(right);
var carryParagraphProperties = ({
  tr,
  position,
  source,
  styleResolver,
  numbering,
  revision
}) => {
  const target = tr.doc.nodeAt(position);
  if (!target || target.type !== source.type) {
    return { tr, changed: false, tracked: false };
  }
  const previousFormatting = paragraphPropertiesSnapshot(target);
  const formatting = paragraphPropertiesSnapshot(source);
  if (!paragraphPropertySnapshotsDiffer(previousFormatting, formatting)) {
    return { tr, changed: false, tracked: false };
  }
  const existing = expectParagraphAttrs(target)._propertyChanges;
  const tracked = revision !== undefined && !hasSerializableParagraphPropertyChange(existing);
  const carried = resolveParagraphChangeAttrs({
    node: target.type.create({
      ...target.attrs,
      _propertyChanges: [
        {
          type: "paragraphPropertyChange",
          info: { id: -1, author: "", date: "1970-01-01T00:00:00Z" },
          previousFormatting: formatting
        }
      ]
    }, target.content, target.marks),
    mode: "reject",
    boundaryCovered: true,
    revisionSet: null,
    styleResolver,
    numbering
  });
  if (!carried) {
    return panic("Paragraph properties did not pass to the paragraph", {
      position
    });
  }
  const changes = [
    ...Array.isArray(existing) ? existing : [],
    ...tracked && revision ? [
      {
        type: "paragraphPropertyChange",
        info: revision,
        previousFormatting
      }
    ] : []
  ];
  tr.setNodeMarkup(position, undefined, {
    ...carried,
    numPrFromStyle: expectParagraphAttrs(source).numPrFromStyle,
    _sectionProperties: target.attrs["_sectionProperties"],
    _propertyChanges: changes.length > 0 ? changes : null
  });
  if (styleResolver) {
    rebaseParagraphRuns({
      previousContext: paragraphRunStyleContext(target, styleResolver),
      paragraphPosition: position,
      styleResolver,
      tr
    });
  }
  return { tr, changed: true, tracked };
};
var paragraphLeftAfter = ({
  doc,
  paragraphPos,
  removedBreakPositions
}) => {
  let position = joinedParagraphPosition(doc, paragraphPos);
  while (position !== null) {
    const next = doc.nodeAt(position) ?? panic("A paragraph join lost its paragraph.");
    const mark = expectParagraphAttrs(next).pPrMark;
    const nextGoes = removedBreakPositions?.has(position) || mark != null && (mark.kind === "del" || mark.kind === "moveFrom" || mark.deletion !== undefined);
    const beyond = nextGoes ? joinedParagraphPosition(doc, position) : null;
    if (beyond === null)
      return position;
    position = beyond;
  }
  return null;
};
var recordedFormatting = paragraphPropertiesSnapshot;
var recordReplacedParagraphProperties = ({
  tr,
  position,
  replaced,
  revision
}) => {
  const target = tr.doc.nodeAt(position);
  if (!target || target.type !== replaced.type)
    return false;
  if (hasSerializableParagraphPropertyChange(expectParagraphAttrs(target)._propertyChanges)) {
    return false;
  }
  const pending = expectParagraphAttrs(replaced)._propertyChanges;
  if (hasSerializableParagraphPropertyChange(pending)) {
    const current = recordedFormatting(target);
    if (pending?.some(({ previousFormatting }) => previousFormatting === undefined || paragraphPropertySnapshotsDiffer(previousFormatting, current)) === true)
      tr.setNodeAttribute(position, "_propertyChanges", pending);
    return false;
  }
  const previousFormatting = recordedFormatting(replaced);
  if (JSON.stringify(previousFormatting) === JSON.stringify(recordedFormatting(target))) {
    return false;
  }
  tr.setNodeAttribute(position, "_propertyChanges", [
    {
      type: "paragraphPropertyChange",
      info: revision,
      previousFormatting
    }
  ]);
  return true;
};
export {
  carryParagraphProperties,
  paragraphLeftAfter,
  paragraphPropertySnapshotsDiffer,
  recordReplacedParagraphProperties
};
