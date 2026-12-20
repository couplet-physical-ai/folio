// src/prosemirror/listNumbering.ts
import {
  mintListInstance,
  restartListInstance
} from "../docx/listNumberingInstances.js";
import { NO_NUMBERING_IDS_IN_USE } from "../docx/numberingIds.js";
import {
  createNumberingMap,
  isBulletLevel
} from "../docx/numberingParser.js";
import { paragraphNumberingReferenceId } from "../docx/numberingReference.js";
import { expectParagraphAttrs } from "./attrs/index.js";
import { withCanonicalCommand } from "./canonicalCommands.js";
import { paragraphPropertiesSnapshot } from "./commands/propertyChangeScope.js";
import { LIST_RENDERING_ATTR_KEYS } from "./listMarker.js";
import { listRenderingFor, recordsListRendering } from "./listRendering.js";
import {
  effectiveParagraphNumbering,
  effectiveParagraphNumberingReference,
  paragraphNumberingAttr,
  paragraphNumberingSourcesFromBoundary
} from "./numberingAttr.js";
import {
  directParagraphIndentation,
  withDirectParagraphIndentation
} from "./paragraphIndentation.js";
import { getDocumentNumbering } from "./plugins/documentNumbering.js";
import { getDocumentStyleResolver } from "./plugins/documentStyleState.js";
import {
  listAttrsFromNumbering,
  listIndentationProvenancePatch
} from "./styles/resolvedStyleAttrs.js";
import { makeRevisionInfo, SUGGESTION_META } from "./suggestionCommands.js";
var PARAGRAPH_NODE = "paragraph";
var listChangeSnapshot = (node, attrs) => {
  const previousFormatting = paragraphPropertiesSnapshot(node.type.create(attrs, node.content, node.marks));
  previousFormatting["numPr"] ??= null;
  previousFormatting["numPrFromStyle"] = attrs["numPrFromStyle"] ?? null;
  for (const key of LIST_RENDERING_ATTR_KEYS) {
    previousFormatting[key] = attrs[key] ?? null;
  }
  return previousFormatting;
};
var originalListFormatting = ({
  record,
  numbering,
  styleResolver
}) => {
  const original = { ...record };
  const inherited = styleResolver ? styleResolver.resolveParagraphStyle(record.styleId ?? undefined).paragraphFormatting?.numPr : record.numPrFromStyle ?? undefined;
  original["numPrFromStyle"] = inherited === undefined ? null : paragraphNumberingAttr(inherited);
  if (recordsListRendering(record))
    return original;
  Object.assign(original, listRenderingFor(effectiveParagraphNumbering({
    numPr: record.numPr ?? undefined,
    numPrFromStyle: inherited
  }), numbering));
  original["numPr"] = record.numPr ?? null;
  return original;
};
var canonicalJson = (value) => JSON.stringify(value, (_key, nested) => nested !== null && typeof nested === "object" && !Array.isArray(nested) ? Object.fromEntries(Object.entries(nested).filter(([, entry]) => entry !== null && entry !== undefined).toSorted(([left], [right]) => left.localeCompare(right))) : nested);
var trackListChange = ({
  current,
  next,
  rev,
  numbering,
  styleResolver
}) => {
  const currentAttrs = expectParagraphAttrs(current);
  const existing = currentAttrs._propertyChanges ?? [];
  const pending = existing.find(({ info }) => info.provenance !== "suggested");
  const retained = existing.filter((change) => change !== pending);
  const previousFormatting = pending?.previousFormatting ? originalListFormatting({
    record: pending.previousFormatting,
    numbering,
    styleResolver
  }) : listChangeSnapshot(current, currentAttrs);
  const ownPending = pending !== undefined && pending.info.author === rev.author;
  if (ownPending && canonicalJson(previousFormatting) === canonicalJson(listChangeSnapshot(current, next))) {
    return { ...next, _propertyChanges: retained.length > 0 ? retained : null };
  }
  const record = pending && !ownPending ? { ...pending, previousFormatting } : {
    type: "paragraphPropertyChange",
    info: { id: rev.id, author: rev.author, date: rev.date },
    previousFormatting
  };
  return { ...next, _propertyChanges: [...retained, record] };
};
var levelKind = (level) => isBulletLevel(level) ? "bullet" : "numbered";
var levelTextShape = (lvlText) => lvlText.replaceAll(/%\d/gu, "%");
var levelMatches = (level, request) => {
  if (levelKind(level) !== request.kind) {
    return false;
  }
  const { format } = request;
  return format === undefined || level.numFmt === format.numFmt && levelTextShape(level.lvlText) === levelTextShape(format.lvlText);
};
var directListMembership = (node, numbering) => {
  if (!node || node.type.name !== PARAGRAPH_NODE) {
    return null;
  }
  const attrs = expectParagraphAttrs(node);
  const effective = effectiveParagraphNumberingReference(paragraphNumberingSourcesFromBoundary({
    numPr: attrs.numPr,
    numPrFromStyle: attrs.numPrFromStyle
  }));
  if (attrs.numPr?.kind !== "reference" || effective === undefined) {
    return null;
  }
  const numId = effective.numId;
  const ilvl = effective.ilvl ?? 0;
  const level = numbering?.getLevel(numId, ilvl) ?? null;
  return level ? { numId, ilvl, level } : null;
};
var isPlainSeparatorParagraph = (node) => {
  if (!node || node.type.name !== PARAGRAPH_NODE) {
    return false;
  }
  const attrs = expectParagraphAttrs(node);
  if (effectiveParagraphNumberingReference(paragraphNumberingSourcesFromBoundary({
    numPr: attrs.numPr,
    numPrFromStyle: attrs.numPrFromStyle
  })) !== undefined) {
    return false;
  }
  let empty = true;
  node.forEach((child) => {
    if (!child.isText || (child.text ?? "").trim().length > 0) {
      empty = false;
    }
  });
  return empty;
};
var siblingOf = ($pos, direction, skipPlainSeparators = false) => {
  const depth = $pos.depth;
  if (depth === 0) {
    return null;
  }
  const parent = $pos.node(depth - 1);
  const step = direction === "before" ? -1 : 1;
  let index = $pos.index(depth - 1) + step;
  while (index >= 0 && index < parent.childCount) {
    const candidate = parent.maybeChild(index);
    if (!skipPlainSeparators || !isPlainSeparatorParagraph(candidate)) {
      return candidate;
    }
    index += step;
  }
  return null;
};
var referencedNumIds = (doc) => {
  const referenced = new Set;
  const add = (numPr) => {
    const numId = paragraphNumberingReferenceId(numPr ?? undefined);
    if (numId !== undefined) {
      referenced.add(numId);
    }
  };
  doc.descendants((node) => {
    if (node.type.name !== PARAGRAPH_NODE) {
      return true;
    }
    const attrs = expectParagraphAttrs(node);
    add(attrs.numPr);
    add(attrs.numPrFromStyle);
    for (const change of attrs._propertyChanges ?? []) {
      add(change.previousFormatting?.numPr);
    }
    return false;
  });
  return referenced;
};
var unusedInstanceFor = (numbering, doc, request) => unusedListInstanceFor(numbering, referencedNumIds(doc), request);
var unusedListInstanceFor = (numbering, referenced, request) => numbering.definitions.nums.find(({ numId, abstractNumId }) => {
  const abstract = numbering.getAbstract(abstractNumId);
  const level = numbering.getLevel(numId, 0);
  return !referenced.has(numId) && abstract !== null && abstract.styleLink === undefined && abstract.numStyleLink === undefined && abstract.levels.every(({ pStyle }) => pStyle === undefined) && level !== null && levelMatches(level, request) && (level.start ?? 1) === (request.start ?? level.start ?? 1);
})?.numId;
var resolveListTarget = ({
  numbering,
  $from,
  $to,
  requests
}) => {
  const [first] = requests;
  if (!first) {
    return null;
  }
  const acrossSeparators = requests.every((request) => request.format === undefined && request.start === undefined);
  const neighbours = acrossSeparators ? [
    siblingOf($from, "before"),
    siblingOf($to, "after"),
    siblingOf($from, "before", true),
    siblingOf($to, "after", true)
  ] : [siblingOf($from, "before"), siblingOf($to, "after")];
  for (const neighbour of neighbours) {
    const membership = directListMembership(neighbour, numbering);
    if (numbering && membership && requests.some((request) => levelMatches(membership.level, request))) {
      return { numId: membership.numId, ilvl: membership.ilvl, numbering };
    }
  }
  const unused = numbering ? unusedInstanceFor(numbering, $from.doc, first) : undefined;
  if (numbering && unused !== undefined) {
    return { numId: unused, ilvl: 0, numbering };
  }
  const minted = mintListInstance(numbering?.definitions, first, NO_NUMBERING_IDS_IN_USE);
  return {
    numId: minted.numId,
    ilvl: 0,
    numbering: createNumberingMap(minted.definitions)
  };
};
var normalizeDirectIndentationForNewListItem = (direct, levelPPr) => {
  if (direct === undefined) {
    return;
  }
  const levelLeft = levelPPr?.indentLeft;
  const levelFirstLine = levelPPr?.indentFirstLine;
  const levelHanging = levelPPr?.hangingIndent === true;
  let markerPosition;
  if (levelLeft !== undefined) {
    markerPosition = levelHanging && levelFirstLine !== undefined ? Math.max(0, levelLeft - Math.abs(levelFirstLine)) : levelLeft;
  }
  const next = { ...direct };
  if (next.indentLeft === 0 || markerPosition !== undefined && next.indentLeft === markerPosition) {
    Reflect.deleteProperty(next, "indentLeft");
  }
  if (next.indentFirstLine === 0 || next.hangingIndent === true && levelHanging && levelFirstLine !== undefined && next.indentFirstLine !== undefined && Math.abs(next.indentFirstLine) === Math.abs(levelFirstLine)) {
    Reflect.deleteProperty(next, "indentFirstLine");
    Reflect.deleteProperty(next, "hangingIndent");
  } else if (next.indentFirstLine === undefined && next.hangingIndent === false) {
    Reflect.deleteProperty(next, "hangingIndent");
  }
  return Object.keys(next).length > 0 ? next : undefined;
};
var directIndentationForListItem = (attrs, numPr, numbering) => {
  const direct = directParagraphIndentation(attrs);
  if (direct === undefined) {
    return;
  }
  const alreadyNumbered = effectiveParagraphNumberingReference(paragraphNumberingSourcesFromBoundary({
    numPr: attrs.numPr,
    numPrFromStyle: attrs.numPrFromStyle
  })) !== undefined;
  if (alreadyNumbered) {
    return direct;
  }
  return normalizeDirectIndentationForNewListItem(direct, numbering.getLevel(numPr.numId, numPr.ilvl)?.pPr);
};
var listItemAttrs = (attrs, { numId, ilvl }, numbering) => {
  const direct = directIndentationForListItem(attrs, { numId, ilvl }, numbering);
  return {
    ...attrs,
    ...listAttrsFromNumbering({ numId, ilvl }, numbering),
    ...listIndentationProvenancePatch({
      direct,
      styleFormatting: attrs._styleResolvedFormatting,
      numberingSource: "paragraph",
      numPr: { numId, ilvl },
      numbering
    }),
    _originalFormatting: withDirectParagraphIndentation(attrs._originalFormatting, direct) ?? null,
    listImplicitChildLevelAdvances: attrs["listImplicitChildLevelAdvances"] ?? null,
    listFoldedMarkerSuffix: attrs["listFoldedMarkerSuffix"] ?? undefined,
    listMarkerSecondSlotOffsetTwips: attrs["listMarkerSecondSlotOffsetTwips"] ?? null
  };
};
var applyParagraphUpdates = ({
  tr,
  state,
  updates
}) => {
  const rev = makeRevisionInfo(state);
  const numbering = getDocumentNumbering(state);
  const styleResolver = getDocumentStyleResolver(state);
  for (const { pos, node, next } of updates) {
    const attrs = rev ? trackListChange({
      current: node,
      next,
      rev,
      numbering,
      styleResolver
    }) : next;
    tr.setNodeMarkup(pos, undefined, attrs);
  }
  if (rev) {
    tr.setMeta(SUGGESTION_META, true);
  }
};
var selectedListParagraph = (state) => {
  const { $from } = state.selection;
  if ($from.parent.type.name !== PARAGRAPH_NODE || $from.depth === 0) {
    return null;
  }
  const membership = directListMembership($from.parent, getDocumentNumbering(state));
  return membership ? { pos: $from.before(), node: $from.parent, membership } : null;
};
var itemsFrom = (state, numId, fromPos) => {
  const numbering = getDocumentNumbering(state);
  const items = [];
  state.doc.descendants((node, pos) => {
    if (node.type.name !== PARAGRAPH_NODE) {
      return true;
    }
    if (pos >= fromPos) {
      const membership = directListMembership(node, numbering);
      if (membership?.numId === numId) {
        items.push({ pos, node, membership });
      }
    }
    return false;
  });
  return items;
};
var moveItems = ({
  state,
  items,
  numId,
  numbering
}) => {
  const tr = state.tr;
  applyParagraphUpdates({
    tr,
    state,
    updates: items.map(({ pos, node, membership }) => ({
      pos,
      node,
      next: listItemAttrs(expectParagraphAttrs(node), { numId, ilvl: membership.ilvl }, numbering)
    }))
  });
  return tr.scrollIntoView();
};
var setNumberingValue = (value) => withCanonicalCommand((state, dispatch) => {
  if (!Number.isSafeInteger(value) || value < 0) {
    return false;
  }
  const selected = selectedListParagraph(state);
  const numbering = getDocumentNumbering(state);
  const abstractNumId = selected ? numbering?.getAbstractNumId(selected.membership.numId) : null;
  if (!selected || !numbering || abstractNumId === null || abstractNumId === undefined) {
    return false;
  }
  if (!dispatch) {
    return true;
  }
  const restarted = restartListInstance(numbering.definitions, { abstractNumId, ilvl: selected.membership.ilvl, start: value }, NO_NUMBERING_IDS_IN_USE);
  dispatch(moveItems({
    state,
    items: itemsFrom(state, selected.membership.numId, selected.pos),
    numId: restarted.numId,
    numbering: createNumberingMap(restarted.definitions)
  }));
  return true;
}, () => [{ type: "restartNumbering", start: value }]);
var restartNumbering = withCanonicalCommand((state, dispatch) => setNumberingValue(1)(state, dispatch), () => [{ type: "restartNumbering" }]);
var previousListOfKind = (state, beforePos, membership) => {
  const numbering = getDocumentNumbering(state);
  const kind = levelKind(membership.level);
  let found = null;
  state.doc.descendants((node, pos) => {
    if (pos >= beforePos) {
      return false;
    }
    if (node.type.name !== PARAGRAPH_NODE) {
      return true;
    }
    const candidate = directListMembership(node, numbering);
    if (candidate && candidate.numId !== membership.numId && levelKind(candidate.level) === kind) {
      found = candidate.numId;
    }
    return false;
  });
  return found;
};
var continueNumbering = withCanonicalCommand((state, dispatch) => {
  const selected = selectedListParagraph(state);
  const numbering = getDocumentNumbering(state);
  if (!selected || !numbering) {
    return false;
  }
  const previous = previousListOfKind(state, selected.pos, selected.membership);
  if (previous === null) {
    return false;
  }
  if (!dispatch) {
    return true;
  }
  dispatch(moveItems({
    state,
    items: itemsFrom(state, selected.membership.numId, selected.pos),
    numId: previous,
    numbering
  }));
  return true;
}, () => [{ type: "continueNumbering" }]);
var NO_LIST_NUMBERING_MENU = {
  type: "none"
};
var listNumberingMenuState = (state) => restartNumbering(state) ? { type: "listItem", canContinue: continueNumbering(state) } : NO_LIST_NUMBERING_MENU;
export {
  NO_LIST_NUMBERING_MENU,
  applyParagraphUpdates,
  continueNumbering,
  listItemAttrs,
  listNumberingMenuState,
  normalizeDirectIndentationForNewListItem,
  resolveListTarget,
  restartNumbering,
  setNumberingValue,
  unusedListInstanceFor
};
