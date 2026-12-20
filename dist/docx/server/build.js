// src/docx/server/build.ts
import { TaggedError } from "better-result";
import {
  assertValidOoxmlNumericId,
  finalizeParagraphFormatting
} from "@stll/docx-core";
import { mintBookmarkId, reserveBookmarkIds } from "../bookmarkIds.js";
import { mintEndnoteId } from "../noteIds.js";
var InvalidFolioReportBuilderOptionsErrorBase = TaggedError("InvalidFolioReportBuilderOptionsError");
var HYPERLINK_STYLE_ID = "Hyperlink";
var ENDNOTE_REFERENCE_STYLE_ID = "EndnoteReference";
var ENDNOTE_TEXT_STYLE_ID = "EndnoteText";
var TABLE_STYLE_ID = "TableGrid";
var FULL_WIDTH_PCT = 5000;
var HEADING_LEVELS = [1, 2, 3, 4, 5, 6];
var TOC_LEVEL_MIN = 1;
var TOC_LEVEL_MAX = 9;

class InvalidFolioReportBuilderOptionsError extends InvalidFolioReportBuilderOptionsErrorBase {
}
var assertPositiveInteger = (value, path) => {
  if (!Number.isInteger(value) || value < 1) {
    throw new InvalidFolioReportBuilderOptionsError({
      message: `${path} must be a positive integer, got ${String(value)}`,
      path
    });
  }
};
var assertHeadingLevel = (level) => {
  if (!HEADING_LEVELS.some((known) => known === level)) {
    throw new InvalidFolioReportBuilderOptionsError({
      message: `level must be one of ${HEADING_LEVELS.join(", ")}, got ${String(level)}`,
      path: "level"
    });
  }
};
var assertTocLevels = ({ from, to }) => {
  const inRange = (value) => Number.isInteger(value) && value >= TOC_LEVEL_MIN && value <= TOC_LEVEL_MAX;
  if (!inRange(from) || !inRange(to) || from > to) {
    throw new InvalidFolioReportBuilderOptionsError({
      message: `levels must satisfy ${TOC_LEVEL_MIN} <= from <= to <= ${TOC_LEVEL_MAX}, got ${String(from)}-${String(to)}`,
      path: "levels"
    });
  }
};
var run = (text, formatting) => ({
  type: "run",
  ...formatting ? { formatting } : {},
  content: [{ type: "text", text }]
});
var paragraph = (content, formatting) => {
  const finalizedFormatting = finalizeParagraphFormatting(formatting);
  return {
    type: "paragraph",
    ...finalizedFormatting === undefined ? {} : { formatting: finalizedFormatting },
    content: typeof content === "string" ? [run(content)] : content
  };
};
var heading = ({ text, level }) => {
  assertHeadingLevel(level);
  return paragraph(text, { styleId: `Heading${level}` });
};
var pageBreak = () => ({
  type: "paragraph",
  content: [{ type: "run", content: [{ type: "break", breakType: "page" }] }]
});
var hyperlink = ({
  text,
  formatting,
  tooltip,
  href,
  anchor
}) => ({
  type: "hyperlink",
  ...href !== undefined ? { href } : { anchor },
  ...tooltip !== undefined ? { tooltip } : {},
  children: [run(text, { styleId: HYPERLINK_STYLE_ID, ...formatting })]
});
var bookmark = ({
  name,
  content,
  id
}) => {
  if (id !== undefined) {
    assertValidOoxmlNumericId({
      value: id,
      partPath: "word/document.xml",
      elementName: "w:bookmarkStart",
      attributeName: "w:id"
    });
    reserveBookmarkIds([id]);
  }
  const bookmarkId = id ?? mintBookmarkId();
  const start = { type: "bookmarkStart", id: bookmarkId, name };
  const end = { type: "bookmarkEnd", id: bookmarkId };
  return [start, ...content, end];
};
var cellWidth = (columnWidths, gridIndex, gridSpan) => {
  if (!columnWidths) {
    return;
  }
  let width = 0;
  for (let column = gridIndex;column < gridIndex + gridSpan; column++) {
    const columnWidth = columnWidths.at(column);
    if (columnWidth === undefined) {
      return;
    }
    width += columnWidth;
  }
  return width;
};
var buildCell = ({
  spec,
  columnWidths,
  gridIndex,
  shading,
  textFormatting
}) => {
  const resolved = typeof spec === "string" ? { content: [paragraph([run(spec, textFormatting)])], shading } : { ...spec, shading: spec.shading ?? shading };
  const gridSpan = resolved.gridSpan ?? 1;
  assertPositiveInteger(gridSpan, "gridSpan");
  const width = cellWidth(columnWidths, gridIndex, gridSpan);
  const formatting = {
    ...width !== undefined ? { width: { type: "dxa", value: width } } : {},
    ...resolved.shading ? { shading: resolved.shading } : {},
    ...resolved.gridSpan !== undefined ? { gridSpan: resolved.gridSpan } : {},
    ...resolved.vMerge !== undefined ? { vMerge: resolved.vMerge } : {}
  };
  return {
    type: "tableCell",
    ...Object.keys(formatting).length > 0 ? { formatting } : {},
    content: resolved.content.length > 0 ? resolved.content : [paragraph([])]
  };
};
var buildRow = ({
  cells,
  columnWidths,
  shading,
  textFormatting,
  header
}) => {
  const built = [];
  let gridIndex = 0;
  for (const spec of cells) {
    const cell = buildCell({
      spec,
      columnWidths,
      gridIndex,
      shading,
      textFormatting
    });
    built.push(cell);
    gridIndex += cell.formatting?.gridSpan ?? 1;
  }
  return {
    type: "tableRow",
    ...header ? { formatting: { header: true, cantSplit: true } } : {},
    cells: built
  };
};
var table = ({
  header,
  rows,
  columnWidths,
  headerShading,
  repeatHeader = true
}) => {
  columnWidths?.forEach((width, index) => assertPositiveInteger(width, `columnWidths[${index}]`));
  const builtRows = [];
  if (header) {
    builtRows.push(buildRow({
      cells: header,
      columnWidths,
      shading: headerShading,
      textFormatting: { bold: true },
      header: repeatHeader
    }));
  }
  for (const cells of rows) {
    builtRows.push(buildRow({
      cells,
      columnWidths,
      shading: undefined,
      textFormatting: undefined,
      header: false
    }));
  }
  return {
    type: "table",
    formatting: {
      styleId: TABLE_STYLE_ID,
      width: { type: "pct", value: FULL_WIDTH_PCT },
      layout: columnWidths ? "fixed" : "autofit"
    },
    ...columnWidths ? { columnWidths } : {},
    rows: builtRows
  };
};
var endnote = (doc, content) => {
  const endnotes = doc.package.endnotes ?? [];
  doc.package.endnotes = endnotes;
  const id = mintEndnoteId(endnotes.map((note) => note.id));
  const body = typeof content === "string" ? [paragraph(content, { styleId: ENDNOTE_TEXT_STYLE_ID })] : content;
  const note = { type: "endnote", id, content: body };
  endnotes.push(note);
  return {
    type: "run",
    formatting: { styleId: ENDNOTE_REFERENCE_STYLE_ID },
    content: [{ type: "endnoteRef", id }]
  };
};
var DEFAULT_TOC_LEVELS = { from: 1, to: 3 };
var DEFAULT_TOC_PLACEHOLDER = "Update the field to build the table of contents.";
var createTableOfContentsField = ({
  levels = DEFAULT_TOC_LEVELS,
  hyperlinks = true,
  placeholderText = DEFAULT_TOC_PLACEHOLDER
} = {}) => {
  assertTocLevels(levels);
  const switches = [`\\o "${levels.from}-${levels.to}"`];
  if (hyperlinks) {
    switches.push("\\h");
  }
  switches.push("\\z", "\\u");
  const field = {
    type: "complexField",
    instruction: `TOC ${switches.join(" ")}`,
    fieldType: "TOC",
    fieldCode: [],
    fieldResult: [run(placeholderText)],
    dirty: true
  };
  return { type: "paragraph", content: [field] };
};
export {
  HEADING_LEVELS,
  InvalidFolioReportBuilderOptionsError,
  bookmark,
  createTableOfContentsField,
  endnote,
  heading,
  hyperlink,
  pageBreak,
  paragraph,
  run,
  table
};
