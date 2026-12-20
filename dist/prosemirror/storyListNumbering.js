// src/prosemirror/storyListNumbering.ts
import { Transform } from "prosemirror-transform";
import {
  createNumberingIdAllocator,
  numberingNumIdsTaken
} from "../docx/numberingIds.js";
import { getCachedNumberingMap, isBulletLevel } from "../docx/numberingParser.js";
import { paragraphNumberingReference } from "../docx/numberingReference.js";
import { expectParagraphAttrs } from "./attrs/index.js";
import {
  completeNumberingForDoc,
  paragraphListReferences
} from "./listInstanceReferences.js";
import { paragraphNumberingAttr } from "./numberingAttr.js";
import { getPackageNumberingDefinitions } from "./plugins/documentNumbering.js";
var remappedNumPr = (numPr, numIds) => {
  if (numPr?.kind !== "reference")
    return numPr;
  const next = numIds.get(numPr.numId);
  if (next === undefined) {
    return numPr;
  }
  return paragraphNumberingAttr(paragraphNumberingReference(numPr.ilvl === undefined ? { numId: next } : { numId: next, ilvl: numPr.ilvl }));
};
var remappedAbstractNumId = (abstractNumId, remap) => {
  if (abstractNumId === null || abstractNumId === undefined || remap.baseAbstractNumIds.has(abstractNumId)) {
    return abstractNumId;
  }
  let next = remap.abstractNumIds.get(abstractNumId);
  if (next === undefined) {
    next = remap.abstractIds.next();
    remap.abstractNumIds.set(abstractNumId, next);
  }
  return next;
};
var storyListNumbering = (state, numbering) => {
  const packageDefinitions = getPackageNumberingDefinitions(state);
  const storyBase = new Set((packageDefinitions?.nums ?? []).map(({ numId }) => numId));
  const defined = new Set((numbering?.nums ?? []).map(({ numId }) => numId));
  const definedMap = numbering ? getCachedNumberingMap(numbering) : null;
  const referenced = new Set;
  const colliding = new Set;
  const existingAbstractNumIds = new Set([
    ...(numbering?.abstractNums ?? []).map(({ abstractNumId }) => abstractNumId),
    ...(packageDefinitions?.abstractNums ?? []).map(({ abstractNumId }) => abstractNumId)
  ]);
  state.doc.descendants((node) => {
    if (node.type.name !== "paragraph") {
      return true;
    }
    for (const numId of paragraphListReferences(node)) {
      referenced.add(numId);
    }
    const attrs = expectParagraphAttrs(node);
    if (typeof attrs.listAbstractNumId === "number")
      existingAbstractNumIds.add(attrs.listAbstractNumId);
    for (const change of attrs._propertyChanges ?? []) {
      const abstractId = change.previousFormatting?.listAbstractNumId;
      if (typeof abstractId === "number")
        existingAbstractNumIds.add(abstractId);
    }
    const statedNumbering = attrs.numPr;
    if (statedNumbering?.kind === "reference" && !storyBase.has(statedNumbering.numId) && definedMap?.hasNumbering(statedNumbering.numId)) {
      const level = definedMap.getLevel(statedNumbering.numId, statedNumbering.ilvl ?? 0);
      const sameList = level !== null && isBulletLevel(level) === (attrs.listIsBullet === true) && (attrs.listAbstractNumId ?? undefined) === (definedMap.getAbstractNumId(statedNumbering.numId) ?? undefined);
      if (!sameList) {
        colliding.add(statedNumbering.numId);
      }
    }
    return false;
  });
  if (colliding.size === 0) {
    return {
      doc: state.doc,
      numbering: completeNumberingForDoc(numbering, state.doc)
    };
  }
  const existingNumIds = [
    ...defined,
    ...referenced,
    ...numberingNumIdsTaken(numbering),
    ...numberingNumIdsTaken(packageDefinitions)
  ];
  const numIds = createNumberingIdAllocator("num", existingNumIds);
  const remap = {
    numIds: new Map([...colliding].map((numId) => [numId, numIds.next()])),
    baseAbstractNumIds: new Set((packageDefinitions?.abstractNums ?? []).map(({ abstractNumId }) => abstractNumId)),
    abstractNumIds: new Map,
    abstractIds: createNumberingIdAllocator("abstract", existingAbstractNumIds)
  };
  const tr = new Transform(state.doc);
  state.doc.descendants((node, pos) => {
    if (node.type.name !== "paragraph") {
      return true;
    }
    const attrs = expectParagraphAttrs(node);
    const numId = attrs.numPr?.kind === "reference" ? attrs.numPr.numId : undefined;
    const moves = numId !== undefined && remap.numIds.has(numId);
    const changes = attrs._propertyChanges?.map((change) => {
      const previous = change.previousFormatting;
      const previousNumId = previous?.numPr?.kind === "reference" ? previous.numPr.numId : undefined;
      if (!previous || previousNumId === undefined || !remap.numIds.has(previousNumId)) {
        return change;
      }
      return {
        ...change,
        previousFormatting: {
          ...previous,
          numPr: remappedNumPr(previous.numPr, remap.numIds),
          listAbstractNumId: remappedAbstractNumId(previous.listAbstractNumId, remap) ?? undefined
        }
      };
    });
    const changesMoved = changes?.some((change, index) => change !== attrs._propertyChanges?.[index]);
    if (moves || changesMoved) {
      tr.setNodeMarkup(pos, undefined, {
        ...node.attrs,
        ...moves ? {
          numPr: remappedNumPr(attrs.numPr, remap.numIds),
          listAbstractNumId: remappedAbstractNumId(attrs.listAbstractNumId, remap) ?? null
        } : {},
        ...changesMoved ? { _propertyChanges: changes } : {}
      });
    }
    return false;
  });
  return { doc: tr.doc, numbering: completeNumberingForDoc(numbering, tr.doc) };
};
export {
  storyListNumbering
};
