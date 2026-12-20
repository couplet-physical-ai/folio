// src/ai-edits/tableNodes.ts
import { signatureCellLines } from "@stll/docx-core";
import { cleanTextInlineNodes } from "./clean-text.js";
import { splitCellParagraphTexts } from "./table-row-column-mutations.js";
var buildTableNode = ({
  schema,
  rows,
  revision
}) => {
  const paragraphType = schema.nodes["paragraph"];
  const cellType = schema.nodes["tableCell"];
  const rowType = schema.nodes["tableRow"];
  const tableType = schema.nodes["table"];
  if (!paragraphType || !cellType || !rowType || !tableType || rows.length === 0) {
    return null;
  }
  const insertionType = schema.marks["insertion"];
  const marks = revision && insertionType ? [
    insertionType.create({
      revisionId: revision.revisionId,
      author: revision.author,
      date: revision.date,
      ...revision.initials != null && { initials: revision.initials },
      ...revision.provenance != null && {
        provenance: revision.provenance
      },
      ...revision.suggestionId != null && {
        suggestionId: revision.suggestionId
      }
    })
  ] : undefined;
  const rowNodes = rows.map((cells) => rowType.create(revision ? { trIns: revision } : null, cells.map((text) => cellType.create(null, splitCellParagraphTexts(text).map((line) => paragraphType.create(null, line.length > 0 ? cleanTextInlineNodes({ schema, text: line, marks }) : null))))));
  return tableType.create(null, rowNodes);
};
var buildSignatureTableNode = ({
  schema,
  parties
}) => {
  const paragraphType = schema.nodes["paragraph"];
  const cellType = schema.nodes["tableCell"];
  const rowType = schema.nodes["tableRow"];
  const tableType = schema.nodes["table"];
  if (!paragraphType || !cellType || !rowType || !tableType) {
    return null;
  }
  const emphasisMark = {
    bold: schema.marks["bold"],
    italic: schema.marks["italic"],
    none: undefined
  };
  const cells = parties.map((party) => cellType.create({}, signatureCellLines(party).map(({ text, styleId, emphasis }) => {
    const mark = emphasisMark[emphasis];
    const marks = mark ? [mark.create()] : [];
    return paragraphType.create({ styleId }, text.length > 0 ? schema.text(text, marks) : null);
  })));
  return tableType.create({}, rowType.create({}, cells));
};
export {
  buildSignatureTableNode,
  buildTableNode
};
