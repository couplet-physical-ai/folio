// src/prosemirror/listInstanceReferences.ts
import {
  completeListNumbering
} from "../docx/listNumberingInstances.js";
import { expectParagraphAttrs } from "./attrs/index.js";
import {
  hasListRendering,
  listRenderingFromAttrs
} from "./listRenderingAttrs.js";
import {
  effectiveParagraphNumberingReference,
  paragraphNumberingSourcesFromBoundary
} from "./numberingAttr.js";
var PARAGRAPH_NODE = "paragraph";
var collectReference = (attrs, sink) => {
  const numbering = effectiveParagraphNumberingReference(paragraphNumberingSourcesFromBoundary({
    numPr: attrs.numPr,
    numPrFromStyle: attrs.numPrFromStyle
  }));
  if (numbering === undefined || sink.isDefined(numbering.numId)) {
    return;
  }
  if (attrs.listMarkerHidden === true || !hasListRendering(attrs)) {
    return;
  }
  sink.references.push({
    numId: numbering.numId,
    ilvl: numbering.ilvl,
    rendering: listRenderingFromAttrs({ attrs, numId: numbering.numId })
  });
};
var undefinedListInstanceReferences = (doc, isDefined) => {
  const sink = { isDefined, references: [] };
  doc.descendants((node) => {
    if (node.type.name !== PARAGRAPH_NODE) {
      return true;
    }
    const attrs = expectParagraphAttrs(node);
    collectReference(attrs, sink);
    for (const change of attrs._propertyChanges ?? []) {
      const previous = change.previousFormatting;
      if (previous) {
        collectReference(previous, sink);
      }
    }
    return false;
  });
  return sink.references;
};
var paragraphListReferences = (node) => {
  if (node.type.name !== PARAGRAPH_NODE) {
    return [];
  }
  const attrs = expectParagraphAttrs(node);
  const numIds = [];
  const add = (source) => {
    const numbering = effectiveParagraphNumberingReference(paragraphNumberingSourcesFromBoundary({
      numPr: source.numPr,
      numPrFromStyle: source.numPrFromStyle
    }));
    if (numbering !== undefined)
      numIds.push(numbering.numId);
  };
  add(attrs);
  for (const change of attrs._propertyChanges ?? []) {
    const previous = change.previousFormatting;
    if (previous)
      add(previous);
  }
  return numIds;
};
var completeNumberingForDoc = (definitions, doc) => {
  const defined = new Set((definitions?.nums ?? []).map(({ numId }) => numId));
  return completeListNumbering(definitions, undefinedListInstanceReferences(doc, (numId) => defined.has(numId)));
};
export {
  completeNumberingForDoc,
  paragraphListReferences
};
