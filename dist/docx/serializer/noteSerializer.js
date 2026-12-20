// src/docx/serializer/noteSerializer.ts
import { noteUsesCustomMark } from "@stll/docx-core/ops";
import { hasNoteReferenceMark } from "../noteReferenceMark.js";
import { serializeBlockCustomXml } from "./blockCustomXmlSerializer.js";
import { serializeBlockSdt } from "./blockSdtSerializer.js";
import {
  serializeBookmarkMarker,
  serializeCommentRangeMarker,
  serializeMoveRangeMarker
} from "./markupRangeAttributes.js";
import { serializeParagraph } from "./paragraphSerializer.js";
import {
  serializePartElement
} from "./partNamespaces.js";
import { serializeTable } from "./tableSerializer.js";
var NOTE_BASELINE_PREFIXES = [
  "wpc",
  "mc",
  "o",
  "r",
  "m",
  "v",
  "a",
  "pic",
  "wp14",
  "wp",
  "w10",
  "w",
  "w14",
  "w15",
  "w16",
  "w16cex",
  "w16cid",
  "w16sdtdh",
  "w16se",
  "wpg",
  "wps"
];
var serializeNotePart = (elementName, body) => `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
` + serializePartElement({
  partPath: `word/${elementName}s.xml`,
  rootName: `w:${elementName}s`,
  baselinePrefixes: NOTE_BASELINE_PREFIXES,
  sourceBindings: undefined,
  body
});
function serializeBlock(block) {
  switch (block.type) {
    case "paragraph":
      return serializeParagraph(block);
    case "table":
      return serializeTable(block, serializeParagraph);
    case "blockSdt":
      return serializeBlockSdt(block, serializeBlock);
    case "blockCustomXml":
      return serializeBlockCustomXml(block, serializeBlock);
    case "preservedBlock":
      return block.xml;
    case "bookmarkStart":
    case "bookmarkEnd":
      return serializeBookmarkMarker(block);
    case "moveFromRangeStart":
    case "moveFromRangeEnd":
    case "moveToRangeStart":
    case "moveToRangeEnd":
      return serializeMoveRangeMarker(block);
    case "commentRangeStart":
    case "commentRangeEnd":
      return serializeCommentRangeMarker(block);
    default: {
      const unreachable = block;
      return unreachable;
    }
  }
}
function serializeNote(elementName, note) {
  const attrs = [];
  if (note.noteType && note.noteType !== "normal") {
    attrs.push(`w:type="${note.noteType}"`);
  }
  attrs.push(`w:id="${note.id}"`);
  const body = note.content.map((block) => serializeBlock(block)).join("");
  return `<w:${elementName} ${attrs.join(" ")}>${body}</w:${elementName}>`;
}
var NOTE_SEPARATOR_BODY = '<w:p><w:pPr><w:spacing w:after="0" w:line="240" w:lineRule="auto"/></w:pPr>';
function serializeRequiredNoteSeparators(elementName) {
  return `<w:${elementName} w:type="separator" w:id="-1">${NOTE_SEPARATOR_BODY}` + `<w:r><w:separator/></w:r></w:p></w:${elementName}>` + `<w:${elementName} w:type="continuationSeparator" w:id="0">${NOTE_SEPARATOR_BODY}` + `<w:r><w:continuationSeparator/></w:r></w:p></w:${elementName}>`;
}
function insertNoteReferenceMark({
  xml,
  elementName,
  note,
  customMark
}) {
  if (customMark)
    return xml;
  if (hasNoteReferenceMark(elementName, note.content))
    return xml;
  const paragraphOpen = /<w:p(?=[\s>])[^>]*>/u.exec(xml);
  if (!paragraphOpen) {
    const referenceParagraph = `<w:p><w:r><w:rPr><w:rStyle w:val="${elementName === "footnote" ? "FootnoteReference" : "EndnoteReference"}"/></w:rPr>` + `<w:${elementName}Ref/></w:r></w:p>`;
    return `${referenceParagraph}${xml}`;
  }
  const paragraphStart = paragraphOpen.index + paragraphOpen[0].length;
  const paragraphEnd = xml.indexOf("</w:p>", paragraphStart);
  const propertiesEnd = xml.indexOf("</w:pPr>", paragraphStart);
  const insertAt = propertiesEnd !== -1 && propertiesEnd < paragraphEnd ? propertiesEnd + "</w:pPr>".length : paragraphStart;
  const referenceRun = `<w:r><w:rPr><w:rStyle w:val="${elementName === "footnote" ? "FootnoteReference" : "EndnoteReference"}"/></w:rPr>` + `<w:${elementName}Ref/></w:r>`;
  return `${xml.slice(0, insertAt)}${referenceRun}${xml.slice(insertAt)}`;
}
function serializeNewNotePart({
  elementName,
  notes,
  document,
  sourceNoteIds
}) {
  const serializedNotes = notes.map((note) => {
    const xml = serializeNote(elementName, note);
    return sourceNoteIds?.has(note.id) === true ? xml : insertNoteReferenceMark({
      xml,
      elementName,
      note,
      customMark: document ? noteUsesCustomMark(document, note) : false
    });
  }).join("");
  return serializeNotePart(elementName, serializeRequiredNoteSeparators(elementName) + serializedNotes);
}
function serializeFootnotes(footnotes) {
  return serializeNotePart("footnote", footnotes.map((fn) => serializeNote("footnote", fn)).join(""));
}
function serializeEndnotes(endnotes) {
  return serializeNotePart("endnote", endnotes.map((en) => serializeNote("endnote", en)).join(""));
}
function serializeNewFootnotesPart(footnotes, context = {}) {
  return serializeNewNotePart({
    ...context,
    elementName: "footnote",
    notes: footnotes
  });
}
function serializeNewEndnotesPart(endnotes, context = {}) {
  return serializeNewNotePart({
    ...context,
    elementName: "endnote",
    notes: endnotes
  });
}
export {
  serializeEndnotes,
  serializeFootnotes,
  serializeNewEndnotesPart,
  serializeNewFootnotesPart
};
