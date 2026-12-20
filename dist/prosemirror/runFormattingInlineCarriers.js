// src/prosemirror/runFormattingInlineCarriers.ts
import { panic } from "better-result";
import { Mark } from "prosemirror-model";
import { decodeOoxmlSymbolCharacter } from "../utils/ooxmlSymbol.js";
import {
  expectFieldAttrs,
  expectPreservedXmlAttrs,
  expectSymbolAttrs
} from "./attrs/index.js";
import { PRESERVED_XML_LEVELS } from "./schema/nodes.js";
var RUN_FORMATTING_INLINE_ATOM_DISPOSITIONS = Object.freeze({
  bookmarkBoundary: "not-a-run",
  commentRangeBoundary: "not-a-run",
  commentReference: "not-a-run",
  field: "field-run",
  hardBreak: "break-run",
  image: "not-a-run",
  math: "not-a-run",
  moveRangeBoundary: "not-a-run",
  noteMarker: "note-marker-run",
  pageBreakRun: "page-break-carrier",
  preservedXml: "preserved-xml-run",
  rangeAnchor: "not-a-run",
  renderedPageBreak: "not-a-run",
  shape: "not-a-run",
  structuredField: "structured-field",
  symbol: "symbol-run",
  tab: "tab-run",
  text: "text-run",
  textBoxAnchor: "not-a-run"
});
var dispositionsByName = new Map(Object.entries(RUN_FORMATTING_INLINE_ATOM_DISPOSITIONS));
var PRESERVED_XML_DISPOSITIONS = {
  [PRESERVED_XML_LEVELS.run]: "preserved-xml-run",
  [PRESERVED_XML_LEVELS.inline]: "not-a-run"
};
var CONTROL_CHARACTER_BY_DISPOSITION = Object.freeze({
  "break-run": `
`,
  "field-run": null,
  "not-a-run": null,
  "note-marker-run": null,
  "page-break-carrier": null,
  "preserved-xml-run": null,
  "structured-field": null,
  "symbol-run": null,
  "tab-run": "\t",
  "text-run": null
});
var runFormattingInlineControlCharacter = (node) => {
  const disposition = runFormattingInlineAtomDisposition(node);
  if (disposition === null) {
    return null;
  }
  return CONTROL_CHARACTER_BY_DISPOSITION[disposition] ?? null;
};
var runFormattingInlineAtomCleanText = (node) => {
  const disposition = runFormattingInlineAtomDisposition(node);
  if (disposition === null) {
    return null;
  }
  return runFormattingInlineAtomResultText(node) ?? CONTROL_CHARACTER_BY_DISPOSITION[disposition];
};
var runFormattingInlineAtomResultText = (node) => {
  if (node.type.name === "preservedXml") {
    return expectPreservedXmlAttrs(node).text;
  }
  return runFormattingInlineAtomDisposition(node) === "field-run" ? expectFieldAttrs(node).displayText ?? "" : null;
};
var runFormattingInlineControlNodeName = (character) => {
  const entry = Object.entries(RUN_FORMATTING_INLINE_ATOM_DISPOSITIONS).find(([, disposition]) => CONTROL_CHARACTER_BY_DISPOSITION[disposition] === character);
  return entry?.[0] ?? null;
};
var runFormattingInlineAtomDisposition = (node) => {
  if (!node.isInline || !node.isAtom) {
    return null;
  }
  const disposition = dispositionsByName.get(node.type.name);
  if (!disposition) {
    return panic(`Inline atom ${JSON.stringify(node.type.name)} has no run-formatting disposition`);
  }
  return disposition === "preserved-xml-run" ? PRESERVED_XML_DISPOSITIONS[expectPreservedXmlAttrs(node).level] : disposition;
};
var applyMarksToRunFormattingRepresentation = ({
  tr,
  representation,
  marks
}) => {
  const { node, position, from, to } = representation;
  if (Mark.sameSet(node.marks, marks)) {
    return;
  }
  if (!node.isText) {
    tr.setNodeMarkup(position, undefined, node.attrs, marks);
    return;
  }
  for (const current of node.marks) {
    if (!marks.some((candidate) => candidate.eq(current))) {
      tr.removeMark(from, to, current.type);
    }
  }
  for (const next of marks) {
    if (!node.marks.some((candidate) => candidate.eq(next))) {
      tr.addMark(from, to, next);
    }
  }
};
var expandRunFormattingCarrier = (node, position) => {
  const disposition = runFormattingInlineAtomDisposition(node);
  if (disposition === null || disposition === "not-a-run") {
    return null;
  }
  if (disposition !== "structured-field") {
    return {
      disposition,
      node,
      position,
      representations: [{ node, position, role: "owner" }]
    };
  }
  const representations = [
    { node, position, role: "owner" }
  ];
  node.descendants((child, relativePosition) => {
    const childDisposition = runFormattingInlineAtomDisposition(child);
    if (childDisposition === null) {
      return true;
    }
    if (childDisposition === "structured-field") {
      return panic("A structured field cannot contain another structured field");
    }
    if (childDisposition !== "not-a-run") {
      representations.push({
        node: child,
        position: position + 1 + relativePosition,
        role: "serialized-result"
      });
    }
    return false;
  });
  return { disposition, node, position, representations };
};
var selectRunFormattingCarrierRepresentations = ({
  doc,
  from,
  to
}) => {
  const selected = [];
  doc.nodesBetween(from, to, (node, position) => {
    if (!node.isInline) {
      return true;
    }
    const carrier = expandRunFormattingCarrier(node, position);
    if (!carrier) {
      return !node.isAtom;
    }
    if (carrier.disposition === "page-break-carrier") {
      return false;
    }
    for (const representation of carrier.representations) {
      if (runFormattingInlineAtomDisposition(representation.node) === "page-break-carrier") {
        continue;
      }
      const representationFrom = Math.max(from, representation.position);
      const representationTo = Math.min(to, representation.position + representation.node.nodeSize);
      if (representationFrom >= representationTo) {
        continue;
      }
      if (carrier.disposition === "structured-field" && representation.role === "owner" && (representationFrom !== representation.position || representationTo !== representation.position + representation.node.nodeSize)) {
        continue;
      }
      selected.push({
        ...representation,
        carrierDisposition: carrier.disposition,
        from: representationFrom,
        to: representationTo
      });
    }
    return false;
  });
  return selected;
};
var runFormattingCarrierReviewText = (carrier) => {
  switch (carrier.disposition) {
    case "tab-run":
    case "break-run":
      return CONTROL_CHARACTER_BY_DISPOSITION[carrier.disposition];
    case "text-run":
      return carrier.node.text ?? "";
    case "page-break-carrier":
    case "note-marker-run":
      return "";
    case "symbol-run": {
      const { char } = expectSymbolAttrs(carrier.node);
      return decodeOoxmlSymbolCharacter(char) ?? "�";
    }
    case "preserved-xml-run":
      return expectPreservedXmlAttrs(carrier.node).text;
    case "field-run":
    case "structured-field":
      return expectFieldAttrs(carrier.node).displayText ?? carrier.node.textContent;
  }
};
export {
  RUN_FORMATTING_INLINE_ATOM_DISPOSITIONS,
  applyMarksToRunFormattingRepresentation,
  expandRunFormattingCarrier,
  runFormattingCarrierReviewText,
  runFormattingInlineAtomCleanText,
  runFormattingInlineAtomDisposition,
  runFormattingInlineAtomResultText,
  runFormattingInlineControlCharacter,
  runFormattingInlineControlNodeName,
  selectRunFormattingCarrierRepresentations
};
