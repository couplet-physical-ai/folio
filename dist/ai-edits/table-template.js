// src/ai-edits/table-template.ts
import {
  Fragment
} from "prosemirror-model";
import {
  cloneTableCellsWithParagraphPropertyCaptures,
  decodeTableCellParagraphSourcePayload,
  proseParagraphAttrsWithoutPropertySource,
  recreateProseNodeWithDetachedParagraphPropertySource
} from "../docx/paragraphPropertySource.js";
import {
  expectHyperlinkMarkAttrs,
  expectTableCellAttrs
} from "../prosemirror/attrs/index.js";
import { RUN_FORMATTING_MARK_NAMES } from "../prosemirror/runFormattingMarkNames.js";
import { stripBlockIdentityAttrs } from "./block-identity.js";
var PACKAGE_BOUND_NODE_NAMES = new Set([
  "image",
  "textBox",
  "textBoxAnchor",
  "shape",
  "bookmarkBoundary",
  "blockBookmarkBoundary",
  "commentReference",
  "commentRangeBoundary",
  "blockCommentRangeBoundary",
  "moveRangeBoundary",
  "blockMoveRangeBoundary"
]);
var PACKAGE_BOUND_MARK_NAMES = new Set([
  "hyperlink",
  "footnoteRef",
  "comment",
  "insertion",
  "deletion",
  "runPropertyChange"
]);
var COMPARISON_STORY_NODE_NAMES = new Set(["image"]);
var canRebindExternalHyperlink = (mark) => {
  if (mark.type.name !== "hyperlink")
    return false;
  const { href, rId } = expectHyperlinkMarkAttrs(mark);
  const hasRelationshipId = typeof rId === "string" && rId.length > 0;
  return href.length > 0 && !href.startsWith("#") || href.length === 0 && !hasRelationshipId;
};
var CLEARED_PARAGRAPH_ATTRS = [
  "bookmarks",
  "_emptyHyperlinks",
  "_propertyChanges",
  "pPrMark",
  "_suggestedInsert",
  "_sectionProperties",
  "renderedPageBreakBefore"
];
var CLEARED_TABLE_ATTRS = ["tblPrChange", "_suggestedInsert"];
var CLEARED_ROW_ATTRS = [
  "trIns",
  "trDel",
  "trPrChange",
  "tblPrExChange"
];
var CLEARED_CELL_ATTRS = ["cellMarker", "tcPrChange"];
var hasAuthoredValue = (value) => {
  if (value === null || value === undefined || value === false || value === "") {
    return false;
  }
  return !Array.isArray(value) || value.length > 0;
};
var clearedAttrsOf = (node) => {
  switch (node.type.spec["tableRole"]) {
    case "table":
      return CLEARED_TABLE_ATTRS;
    case "row":
      return CLEARED_ROW_ATTRS;
    case "cell":
    case "header_cell":
      return CLEARED_CELL_ATTRS;
    default:
      return node.isTextblock ? CLEARED_PARAGRAPH_ATTRS : [];
  }
};
var losesAuthoredAttrs = (node) => clearedAttrsOf(node).some((name) => hasAuthoredValue(node.attrs[name]));
var tableTemplateCanCrossPackageLosslessly = (template, mode = "strict") => {
  let portable = true;
  const inspect = (node) => {
    if (PACKAGE_BOUND_NODE_NAMES.has(node.type.name) && !(mode === "comparison-story" && COMPARISON_STORY_NODE_NAMES.has(node.type.name)) || node.marks.some((mark) => PACKAGE_BOUND_MARK_NAMES.has(mark.type.name) && !(mode === "comparison-story" && canRebindExternalHyperlink(mark))) || losesAuthoredAttrs(node)) {
      portable = false;
      return false;
    }
    return true;
  };
  if (!inspect(template)) {
    return false;
  }
  template.descendants(inspect);
  return portable;
};
var withoutAttrs = (attrs, cleared) => {
  const next = { ...attrs };
  for (const key of cleared) {
    next[key] = null;
  }
  return next;
};
var insertionMarkOf = (schema, revision) => {
  const markType = schema.marks["insertion"];
  if (!revision || !markType) {
    return null;
  }
  const { revisionId, author, date, initials, provenance, suggestionId } = revision;
  return markType.create({
    revisionId,
    author,
    date,
    ...initials !== undefined && { initials },
    ...provenance !== undefined && { provenance },
    ...suggestionId !== undefined && { suggestionId }
  });
};
var copiedAttrs = (node, context) => {
  const sourceAttrs = node.isTextblock ? stripBlockIdentityAttrs(node.attrs) : node.attrs;
  const attrs = withoutAttrs(sourceAttrs, clearedAttrsOf(node));
  switch (node.type.spec["tableRole"]) {
    case "table":
      return attrs;
    case "row":
      return context.revision ? { ...attrs, trIns: context.revision } : attrs;
    case "cell":
    case "header_cell": {
      if (context.clampRowSpan) {
        return {
          ...attrs,
          rowspan: 1,
          _docxVMergeContinuationCells: null
        };
      }
      const continuationCells = expectTableCellAttrs(node)._docxVMergeContinuationCells;
      return continuationCells !== undefined && continuationCells !== null ? {
        ...attrs,
        _docxVMergeContinuationCells: cloneTableCellsWithParagraphPropertyCaptures(decodeTableCellParagraphSourcePayload(continuationCells))
      } : attrs;
    }
    default:
      return attrs;
  }
};
var copyNode = (node, context) => {
  if (PACKAGE_BOUND_NODE_NAMES.has(node.type.name)) {
    return null;
  }
  const marks = node.marks.filter(({ type }) => !PACKAGE_BOUND_MARK_NAMES.has(type.name));
  if (node.isLeaf) {
    return node.mark(node.isInline && context.insertion ? [...marks, context.insertion] : marks);
  }
  const inner = node.type.spec["tableRole"] === "table" ? { ...context, clampRowSpan: false } : context;
  const content = [];
  node.forEach((child) => {
    const copied = copyNode(child, inner);
    if (copied) {
      content.push(copied);
    }
  });
  return recreateProseNodeWithDetachedParagraphPropertySource(node, {
    attrs: copiedAttrs(node, context),
    content: Fragment.fromArray(content),
    marks
  });
};
var tableFromTemplate = ({
  schema,
  template,
  revision
}) => {
  if (template.type.spec["tableRole"] !== "table" || template.childCount === 0) {
    return null;
  }
  return copyNode(template, {
    revision: revision ?? null,
    insertion: insertionMarkOf(schema, revision ?? null),
    clampRowSpan: false
  });
};
var tableRowFromTemplate = ({
  template,
  columnCount
}) => {
  if (template.type.spec["tableRole"] !== "row" || template.childCount === 0) {
    return null;
  }
  let spanned = 0;
  template.forEach((cell) => {
    const colspan = cell.attrs["colspan"];
    spanned += typeof colspan === "number" ? colspan : 1;
  });
  if (spanned !== columnCount) {
    return null;
  }
  return copyNode(template, {
    revision: null,
    insertion: null,
    clampRowSpan: true
  });
};
var NEIGHBOUR_ONLY_CELL_ATTRS = [
  ...CLEARED_CELL_ATTRS,
  "_docxCellId",
  "_omittedGridSlot",
  "contentControls",
  "carrierStack",
  "_preserveVMergeRestart",
  "_docxVMergeContinuationCells"
];
var CELL_SPAN_WIDTH_ATTRS = ["width", "widthType", "_authoredWidth"];
var neighbourCellFormatting = (formatting, spansColumns) => {
  if (formatting === null || formatting === undefined) {
    return null;
  }
  const {
    gridSpan: _gridSpan,
    vMerge: _vMerge,
    conditionalFormat: _conditionalFormat,
    preserved: _preserved,
    sourceXml: _sourceXml,
    width,
    ...rest
  } = formatting;
  return spansColumns || width === undefined ? rest : { ...rest, width };
};
var neighbourRunMarks = (cell) => {
  let marks = [];
  let found = false;
  cell.descendants((node) => {
    if (found)
      return false;
    if (!node.isText)
      return true;
    found = true;
    marks = node.marks.filter(({ type }) => RUN_FORMATTING_MARK_NAMES.has(type.name) && type.name !== "hidden");
    return false;
  });
  return marks;
};
var tableCellShapeFrom = ({
  neighbour,
  columnOffset
}) => {
  const role = neighbour.type.spec["tableRole"];
  if (role !== "cell" && role !== "header_cell") {
    return null;
  }
  const neighbourAttrs = expectTableCellAttrs(neighbour);
  if (neighbourAttrs._omittedGridSlot) {
    return null;
  }
  const spansColumns = neighbourAttrs.colspan > 1;
  const dropped = new Set([
    ...NEIGHBOUR_ONLY_CELL_ATTRS,
    ...spansColumns ? CELL_SPAN_WIDTH_ATTRS : []
  ]);
  const attrs = Object.fromEntries(Object.entries(neighbour.attrs).filter(([key]) => !dropped.has(key)));
  const columnWidth = neighbourAttrs.colwidth?.[columnOffset];
  attrs["colspan"] = 1;
  attrs["rowspan"] = 1;
  attrs["colwidth"] = columnWidth === undefined ? null : [columnWidth];
  attrs["_originalFormatting"] = neighbourCellFormatting(neighbourAttrs._originalFormatting, spansColumns);
  const firstParagraph = neighbour.firstChild;
  const paragraph = firstParagraph?.isTextblock ? firstParagraph.type.create(proseParagraphAttrsWithoutPropertySource(withoutAttrs(stripBlockIdentityAttrs(firstParagraph.attrs), CLEARED_PARAGRAPH_ATTRS))) : null;
  const cell = paragraph === null ? neighbour.type.createAndFill(attrs) : neighbour.type.createChecked(attrs, paragraph);
  return cell === null ? null : {
    cell,
    runMarks: paragraph === null ? [] : neighbourRunMarks(neighbour)
  };
};
export {
  tableCellShapeFrom,
  tableFromTemplate,
  tableRowFromTemplate,
  tableTemplateCanCrossPackageLosslessly
};
