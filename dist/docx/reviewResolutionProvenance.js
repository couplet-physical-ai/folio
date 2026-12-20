// src/docx/reviewResolutionProvenance.ts
import {
  panic,
  Result,
  TaggedError
} from "better-result";
import { escapeXmlAttribute } from "@stll/docx-core";
import {
  MAX_REVISION_ID,
  MAX_TABLE_GEOMETRY_HISTORY_LENGTH,
  MAX_TABLE_PICTURE_ID
} from "@stll/docx-core/model";
import {
  isCopyOriginAncestors,
  isKeptCut,
  isKeptCutPiece
} from "@stll/docx-core/ops";
import { MAX_REVIEW_HISTORY_ATTRIBUTE_LENGTH } from "../reviewHistoryLimits.js";
import { FOLIO_REVIEW_HISTORY_NAMESPACE } from "./reviewHistoryNamespace.js";
import {
  getAttributeByNamespaceUri,
  getLocalName,
  resolveAttributeNamespaceUri,
  WORDPROCESSINGML_NAMESPACE_URIS
} from "./xmlParser.js";
var NAMESPACES = new Set([
  FOLIO_REVIEW_HISTORY_NAMESPACE
]);
var REVIEW_HISTORY_VERSION = 2;
var READABLE_VERSIONS = new Set([
  1,
  REVIEW_HISTORY_VERSION
]);
var SLOT_FIELDS = { space: true, id: true };
var RETAINED_FIELDS = {
  depth: true,
  source: true,
  target: true
};
var JOIN_FIELDS = {
  before: true,
  after: true,
  remove: true,
  retainedAfter: true,
  deferredRemove: true,
  acceptance: true,
  openSides: true,
  plainSides: true,
  handedFrom: true,
  emptiedHolder: true,
  holdsParagraph: true,
  holdsControlText: true,
  closedHolder: true,
  retainedEnclosing: true
};
var HANDED_FROM_FIELDS = {
  before: true,
  after: true
};
var HANDED_JOIN_ORIGINS = {
  older: true,
  later: true
};
var ENCLOSING_FIELDS = {
  levels: true,
  source: true,
  target: true
};
var ENCLOSING_ATTRIBUTE = "retainedEnclosing";
var ACCEPTANCE_POLICIES = {
  "merge-plain-runs": true
};
var HELD_PARAGRAPH_JOINS = {
  "own-joins": true,
  "no-joins": true
};
var PARAGRAPH_MARK_FIELDS = {
  kind: { type: "ooxml" },
  info: { type: "ooxml" },
  resolutionJoin: { type: "private", attribute: "resolutionJoin" },
  survivor: { type: "private", attribute: "rejectionSurvivor" },
  takenOverMark: { type: "private", attribute: "rejectionSurvivor" },
  splitDate: { type: "private", attribute: "splitDate" },
  handsOverProperties: { type: "private", attribute: "handsOverProperties" },
  joinsPastTables: { type: "private", attribute: "joinsPastTables" },
  awaitsFollower: { type: "private", attribute: "awaitsFollower" },
  emptiedCutPiece: { type: "private", attribute: "emptiedCutPiece" },
  deletion: { type: "ooxml" }
};
var DEFERRED_REMOVAL_FIELDS = {
  depth: true,
  blockers: true,
  edge: true,
  handedSide: true
};
var record = (value) => typeof value === "object" && value !== null && !Array.isArray(value);
var natural = (value) => typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
var slots = (value) => Array.isArray(value) && value.every((slot) => record(slot) && Object.keys(slot).every((key) => Object.hasOwn(SLOT_FIELDS, key)) && (slot["space"] === "revision" || slot["space"] === "control") && natural(slot["id"]) && slot["id"] <= MAX_REVISION_ID);
var retained = (value) => Array.isArray(value) && value.every((item) => {
  if (!record(item))
    return false;
  const source = item["source"];
  const target = item["target"];
  return Object.keys(item).every((key) => Object.hasOwn(RETAINED_FIELDS, key)) && natural(item["depth"]) && slots(source) && slots(target) && source.length === target.length && source.every((slot, index) => slot.space === target.at(index)?.space);
});
var enclosingHandoffs = (value) => Array.isArray(value) && value.length > 0 && value.every((item) => {
  if (!record(item))
    return false;
  const levels = item["levels"];
  const source = item["source"];
  const target = item["target"];
  return Object.keys(item).every((key) => Object.hasOwn(ENCLOSING_FIELDS, key)) && natural(levels) && levels >= 1 && levels <= MAX_REVISION_ID && slots(source) && slots(target) && source.length > 0 && source.length === target.length && source.every((slot, index) => slot.space === target.at(index)?.space);
});
var deferredRemovalKey = ({
  depth,
  blockers,
  edge,
  handedSide
}) => JSON.stringify({ depth, blockers, edge, handedSide });
var deferredRemoval = (value) => {
  if (!record(value) || Object.keys(value).some((key) => !Object.hasOwn(DEFERRED_REMOVAL_FIELDS, key)))
    return false;
  const depth = value["depth"];
  const blockers = value["blockers"];
  return (!Object.hasOwn(value, "edge") || value["edge"] === "start" || value["edge"] === "end") && (!Object.hasOwn(value, "handedSide") || value["handedSide"] === "before" || value["handedSide"] === "after") && natural(depth) && depth <= MAX_REVISION_ID && Array.isArray(blockers) && blockers.length > 0 && !blockers.includes(undefined) && new Set(blockers).size === blockers.length && blockers.every((blocker) => natural(blocker) && blocker <= MAX_REVISION_ID);
};
var deferredRemovals = (value) => {
  if (!Array.isArray(value) || value.length === 0 || value.includes(undefined) || !value.every(deferredRemoval))
    return false;
  const groups = value.map(deferredRemovalKey);
  return new Set(groups).size === groups.length;
};
var isHandedFrom = (value) => record(value) && Object.keys(value).length > 0 && Object.entries(value).every(([side, origin]) => Object.hasOwn(HANDED_FROM_FIELDS, side) && typeof origin === "string" && Object.hasOwn(HANDED_JOIN_ORIGINS, origin));
var isResolutionJoins = (value) => record(value) && Object.keys(value).every((key) => Object.hasOwn(JOIN_FIELDS, key)) && natural(value["before"]) && natural(value["after"]) && natural(value["remove"]) && (!Object.hasOwn(value, "acceptance") || typeof value["acceptance"] === "string" && Object.hasOwn(ACCEPTANCE_POLICIES, value["acceptance"])) && (value["retainedAfter"] === undefined || retained(value["retainedAfter"])) && (!Object.hasOwn(value, "deferredRemove") || deferredRemovals(value["deferredRemove"])) && (!Object.hasOwn(value, "openSides") || isBoundaryJoins(value["openSides"])) && (!Object.hasOwn(value, "plainSides") || isBoundaryJoins(value["plainSides"])) && (!Object.hasOwn(value, "handedFrom") || isHandedFrom(value["handedFrom"])) && (!Object.hasOwn(value, "emptiedHolder") || value["emptiedHolder"] === true) && (!Object.hasOwn(value, "holdsParagraph") || typeof value["holdsParagraph"] === "string" && Object.hasOwn(HELD_PARAGRAPH_JOINS, value["holdsParagraph"])) && (!Object.hasOwn(value, "holdsControlText") || value["holdsControlText"] === true) && (!Object.hasOwn(value, "closedHolder") || isBoundaryJoins(value["closedHolder"])) && (!Object.hasOwn(value, ENCLOSING_ATTRIBUTE) || enclosingHandoffs(value[ENCLOSING_ATTRIBUTE]));
var isStoredResolutionJoins = (value) => isResolutionJoins(value) && !Object.hasOwn(value, ENCLOSING_ATTRIBUTE);
var storedJoins = (joins) => {
  const { retainedEnclosing: _handoff, ...stored } = joins;
  return stored;
};
var withEnclosing = (joins, node) => {
  const handoffs = parseAttribute({
    node,
    attribute: ENCLOSING_ATTRIBUTE,
    valid: enclosingHandoffs
  });
  return handoffs === undefined ? joins : { ...joins, retainedEnclosing: handoffs };
};
var serializeEnclosing = (joins) => serializeAttribute({
  attribute: ENCLOSING_ATTRIBUTE,
  value: joins?.retainedEnclosing,
  valid: enclosingHandoffs
});
var isParagraphMarkResolutionJoin = (value) => natural(value) && value <= MAX_REVISION_ID;
var isEncodedParagraphMarkResolutionJoin = (value) => value === null || isParagraphMarkResolutionJoin(value);
var isBoundaryJoins = (value) => Array.isArray(value) && value.length <= 2 && new Set(value).size === value.length && value.every((side) => side === "before" || side === "after");
var ReviewResolutionProvenanceErrorBase = TaggedError("ReviewResolutionProvenanceError");

class ReviewResolutionProvenanceError extends ReviewResolutionProvenanceErrorBase {
}
var decodeProvenance = (encoded, valid) => {
  if (encoded.length > MAX_REVIEW_HISTORY_ATTRIBUTE_LENGTH)
    return { status: "dropped", reason: "invalid" };
  const parsed = Result.try({
    try: () => JSON.parse(encoded),
    catch: () => {
      return;
    }
  });
  if (parsed.isErr())
    return { status: "dropped", reason: "invalid" };
  const decoded = parsed.value;
  if (!record(decoded) || Object.keys(decoded).some((key) => key !== "version" && key !== "value"))
    return { status: "dropped", reason: "invalid" };
  const version = decoded["version"];
  if (!READABLE_VERSIONS.has(version))
    return { status: "dropped", reason: "unsupportedVersion" };
  const value = decoded["value"];
  if (!valid(value, version))
    return { status: "dropped", reason: "invalid" };
  return { status: "read", value, version };
};
var parseAttribute = ({
  node,
  attribute,
  valid
}) => {
  const encoded = getAttributeByNamespaceUri(node, NAMESPACES, attribute);
  if (encoded === null)
    return;
  const decoded = decodeProvenance(encoded, valid);
  return decoded.status === "read" ? decoded.value : undefined;
};
var encodeAttribute = ({
  attribute,
  value,
  valid
}) => {
  if (value === undefined)
    return;
  if (!valid(value)) {
    throw new ReviewResolutionProvenanceError({
      attribute,
      reason: "invalid",
      message: `Invalid or oversized ${attribute} review provenance.`
    });
  }
  const encoded = JSON.stringify({ version: REVIEW_HISTORY_VERSION, value });
  if (encoded.length > MAX_REVIEW_HISTORY_ATTRIBUTE_LENGTH) {
    throw new ReviewResolutionProvenanceError({
      attribute,
      reason: "invalid",
      message: `Oversized ${attribute} review provenance.`
    });
  }
  return encoded;
};
var serializeAttribute = (options) => {
  const encoded = encodeAttribute(options);
  return encoded === undefined ? "" : ` folio:${options.attribute}="${escapeXmlAttribute(encoded)}"`;
};
var withoutVersionOneKept = (value) => {
  const { keptFrom, keptCount, ...rest } = value;
  if (!Object.hasOwn(value, "keptFrom") && !Object.hasOwn(value, "keptCount"))
    return { rest, kept: undefined };
  if (typeof keptFrom !== "string")
    return;
  if (!Object.hasOwn(value, "keptCount"))
    return { rest, kept: { keptFrom } };
  return natural(keptCount) && keptCount >= 1 && keptCount <= MAX_REVISION_ID ? { rest, kept: { keptFrom, keptCount } } : undefined;
};
var readVersionOneJoins = (value) => {
  if (!record(value))
    return;
  const change = withoutVersionOneKept(value);
  if (change === undefined)
    return;
  const { deferredRemove, ...joins } = change.rest;
  const groups = [];
  if (Object.hasOwn(change.rest, "deferredRemove")) {
    if (!Array.isArray(deferredRemove))
      return;
    const stripped = [];
    const written = new Set;
    const seen = new Set;
    for (const group of deferredRemove) {
      const read = record(group) ? withoutVersionOneKept(group) : undefined;
      if (read === undefined || !deferredRemoval(read.rest))
        return;
      const asWritten = JSON.stringify([
        deferredRemovalKey(read.rest),
        read.kept
      ]);
      if (written.has(asWritten))
        return;
      written.add(asWritten);
      const key = deferredRemovalKey(read.rest);
      if (seen.has(key))
        continue;
      seen.add(key);
      stripped.push(read.rest);
      groups.push(read.kept);
    }
    joins["deferredRemove"] = stripped;
  }
  if (!isStoredResolutionJoins(joins))
    return;
  return {
    joins,
    kept: change.kept === undefined ? { groups } : { change: change.kept, groups }
  };
};
var isStoredJoinsOf = (value, version) => version === 1 ? readVersionOneJoins(value) !== undefined : isStoredResolutionJoins(value);
var VERSION_ONE_KEPT = new WeakMap;
var modelJoins = (joins, version) => {
  if (version !== 1) {
    if (!isStoredResolutionJoins(joins))
      return panic("Decoded resolution joins have their version's shape.");
    return joins;
  }
  const read = readVersionOneJoins(joins) ?? panic("Decoded version 1 joins have their version's shape.");
  VERSION_ONE_KEPT.set(read.joins, read.kept);
  return read.joins;
};
var withEnclosingKept = (joins, node) => {
  const enclosed = withEnclosing(joins, node);
  const kept = VERSION_ONE_KEPT.get(joins);
  if (kept !== undefined)
    VERSION_ONE_KEPT.set(enclosed, kept);
  return enclosed;
};
var decodeAttribute = (node, attribute, valid) => {
  const encoded = getAttributeByNamespaceUri(node, NAMESPACES, attribute);
  if (encoded === null)
    return;
  const decoded = decodeProvenance(encoded, valid);
  return decoded.status === "read" ? decoded : undefined;
};
var parseResolutionJoins = (node) => {
  const decoded = decodeAttribute(node, "resolutionJoins", isStoredJoinsOf);
  return decoded === undefined ? undefined : withEnclosingKept(modelJoins(decoded.value, decoded.version), node);
};
var versionOneKeptMarkers = (joins) => VERSION_ONE_KEPT.get(joins);
var parseBoundaryJoins = (node) => parseAttribute({ node, attribute: "boundaryJoins", valid: isBoundaryJoins });
var parseCopyOriginAncestors = (node) => parseAttribute({
  node,
  attribute: "copyOriginAncestors",
  valid: isCopyOriginAncestors
});
var storedKeptCut = (value) => {
  if (!record(value))
    return value;
  const { depth: _ignored, ...cut } = value;
  return cut;
};
var LEGACY_KEPT_CUT_PIECES = new WeakMap;
var legacyKeptCutPiece = (cut) => LEGACY_KEPT_CUT_PIECES.get(cut);
var legacyStoredKeptCut = (value) => {
  if (!record(value))
    return;
  const { piece, ...cut } = value;
  return isKeptCutPiece(piece) && isKeptCut(cut) && cut.holders === undefined ? { cut, piece } : undefined;
};
var isStoredKeptCut = (value) => {
  const cut = storedKeptCut(value);
  return isKeptCut(cut) || legacyStoredKeptCut(cut) !== undefined;
};
var parseKeptCut = (node) => {
  const decoded = decodeAttribute(node, "keptCut", isStoredKeptCut);
  const cut = storedKeptCut(decoded?.value);
  if (isKeptCut(cut))
    return cut;
  const legacy = legacyStoredKeptCut(cut);
  if (legacy === undefined)
    return;
  LEGACY_KEPT_CUT_PIECES.set(legacy.cut, legacy.piece);
  return legacy.cut;
};
var serializeKeptCut = (value) => encodeAttribute({ attribute: "keptCut", value, valid: isKeptCut });
var serializeResolutionJoins = (value) => serializeAttribute({
  attribute: "resolutionJoins",
  value: value === undefined ? undefined : storedJoins(value),
  valid: isStoredResolutionJoins
}) + serializeEnclosing(value);
var serializeBoundaryJoins = (value) => serializeAttribute({
  attribute: "boundaryJoins",
  value,
  valid: isBoundaryJoins
});
var serializeCopyOriginAncestors = (value) => encodeAttribute({
  attribute: "copyOriginAncestors",
  value,
  valid: isCopyOriginAncestors
});
var isStoredRejectionSurvivor = (value) => record(value) && Object.keys(value).length === 1 && (value["takenOverMark"] === null || isRevisionId(value["takenOverMark"]));
var isParagraphMarkSurvivor = (value) => value === "first" || isStoredRejectionSurvivor(value);
var isParagraphMarkSplitDate = (value) => typeof value === "string";
var isParagraphMarkPropertyHandoff = (value) => value === true;
var isParagraphMarkJoinPastTables = (value) => value === true || value === "awaitingTables";
var isParagraphMarkFollowerWait = (value) => value === true;
var isParagraphMarkEmptiedCutPiece = (value) => value === "before" || value === "after";
var parseParagraphMarkResolutionJoin = (node) => {
  const value = parseAttribute({
    node,
    attribute: PARAGRAPH_MARK_FIELDS.resolutionJoin.attribute,
    valid: isEncodedParagraphMarkResolutionJoin
  });
  const survivor = parseAttribute({
    node,
    attribute: PARAGRAPH_MARK_FIELDS.survivor.attribute,
    valid: isParagraphMarkSurvivor
  });
  const splitDate = parseAttribute({
    node,
    attribute: PARAGRAPH_MARK_FIELDS.splitDate.attribute,
    valid: isParagraphMarkSplitDate
  });
  const handsOverProperties = WORDPROCESSINGML_NAMESPACE_URIS.has(node.namespaceUri ?? "") && getLocalName(node.name) === "del" ? parseAttribute({
    node,
    attribute: PARAGRAPH_MARK_FIELDS.handsOverProperties.attribute,
    valid: isParagraphMarkPropertyHandoff
  }) : undefined;
  const joinsPastTables = WORDPROCESSINGML_NAMESPACE_URIS.has(node.namespaceUri ?? "") && getLocalName(node.name) === "del" ? parseAttribute({
    node,
    attribute: PARAGRAPH_MARK_FIELDS.joinsPastTables.attribute,
    valid: isParagraphMarkJoinPastTables
  }) : undefined;
  const awaitsFollower = WORDPROCESSINGML_NAMESPACE_URIS.has(node.namespaceUri ?? "") && (getLocalName(node.name) === "del" || getLocalName(node.name) === "moveFrom") ? parseAttribute({
    node,
    attribute: PARAGRAPH_MARK_FIELDS.awaitsFollower.attribute,
    valid: isParagraphMarkFollowerWait
  }) : undefined;
  const emptiedCutPiece = WORDPROCESSINGML_NAMESPACE_URIS.has(node.namespaceUri ?? "") && (getLocalName(node.name) === "ins" || getLocalName(node.name) === "moveTo") ? parseAttribute({
    node,
    attribute: PARAGRAPH_MARK_FIELDS.emptiedCutPiece.attribute,
    valid: isParagraphMarkEmptiedCutPiece
  }) : undefined;
  return {
    ...value === undefined ? {} : { resolutionJoin: value === null ? undefined : value },
    ...survivor === undefined ? {} : { survivor: "first" },
    ...survivor === undefined || survivor === "first" || survivor.takenOverMark === null ? {} : { takenOverMark: survivor.takenOverMark },
    ...splitDate === undefined ? {} : { splitDate },
    ...handsOverProperties === undefined ? {} : { handsOverProperties },
    ...joinsPastTables === undefined ? {} : { joinsPastTables },
    ...awaitsFollower === undefined ? {} : { awaitsFollower },
    ...emptiedCutPiece === undefined ? {} : { emptiedCutPiece }
  };
};
var paragraphMarkSurvivorOptions = (mark) => ({
  attribute: PARAGRAPH_MARK_FIELDS.survivor.attribute,
  value: mark.survivor === undefined ? undefined : { takenOverMark: mark.takenOverMark ?? null },
  valid: isStoredRejectionSurvivor
});
var paragraphMarkSplitDateOptions = (mark) => ({
  attribute: PARAGRAPH_MARK_FIELDS.splitDate.attribute,
  value: mark.splitDate,
  valid: isParagraphMarkSplitDate
});
var paragraphMarkPropertyHandoffOptions = (mark) => ({
  attribute: PARAGRAPH_MARK_FIELDS.handsOverProperties.attribute,
  value: mark.kind === "del" ? mark.handsOverProperties : undefined,
  valid: isParagraphMarkPropertyHandoff
});
var paragraphMarkJoinPastTablesOptions = (mark) => ({
  attribute: PARAGRAPH_MARK_FIELDS.joinsPastTables.attribute,
  value: mark.kind === "del" ? mark.joinsPastTables : undefined,
  valid: isParagraphMarkJoinPastTables
});
var paragraphMarkFollowerWaitOptions = (mark) => ({
  attribute: PARAGRAPH_MARK_FIELDS.awaitsFollower.attribute,
  value: mark.kind === "del" || mark.kind === "moveFrom" ? mark.awaitsFollower : undefined,
  valid: isParagraphMarkFollowerWait
});
var paragraphMarkEmptiedCutPieceOptions = (mark) => ({
  attribute: PARAGRAPH_MARK_FIELDS.emptiedCutPiece.attribute,
  value: mark.kind === "ins" || mark.kind === "moveTo" ? mark.emptiedCutPiece : undefined,
  valid: isParagraphMarkEmptiedCutPiece
});
var paragraphMarkResolutionJoinOptions = (mark) => ({
  attribute: PARAGRAPH_MARK_FIELDS.resolutionJoin.attribute,
  value: Object.hasOwn(mark, "resolutionJoin") ? mark.resolutionJoin ?? null : undefined,
  valid: isEncodedParagraphMarkResolutionJoin
});
var serializeParagraphMarkResolutionJoin = (mark) => serializeAttribute(paragraphMarkResolutionJoinOptions(mark)) + serializeAttribute(paragraphMarkSurvivorOptions(mark)) + serializeAttribute(paragraphMarkSplitDateOptions(mark)) + serializeAttribute(paragraphMarkPropertyHandoffOptions(mark)) + serializeAttribute(paragraphMarkJoinPastTablesOptions(mark)) + serializeAttribute(paragraphMarkFollowerWaitOptions(mark)) + serializeAttribute(paragraphMarkEmptiedCutPieceOptions(mark));
var paragraphMarkResolutionJoinAttributes = (mark) => {
  const attributes = {};
  for (const options of [
    paragraphMarkResolutionJoinOptions(mark),
    paragraphMarkSurvivorOptions(mark),
    paragraphMarkSplitDateOptions(mark),
    paragraphMarkPropertyHandoffOptions(mark),
    paragraphMarkJoinPastTablesOptions(mark),
    paragraphMarkFollowerWaitOptions(mark),
    paragraphMarkEmptiedCutPieceOptions(mark)
  ]) {
    const encoded = encodeAttribute(options);
    if (encoded !== undefined)
      attributes[`folio:${options.attribute}`] = encoded;
  }
  return attributes;
};
var SPLIT_PIECE_FIELDS = {
  piece: true,
  pieces: true,
  joins: true
};
var isSplitResolutionPiece = (value) => record(value) && Object.keys(value).every((key) => Object.hasOwn(SPLIT_PIECE_FIELDS, key)) && natural(value["piece"]) && natural(value["pieces"]) && value["pieces"] >= 1 && value["piece"] < value["pieces"] && (!Object.hasOwn(value, "joins") || value["piece"] === 0 && isStoredResolutionJoins(value["joins"]));
var isSplitPieceOf = (value, version) => {
  if (version !== 1 || !record(value) || !Object.hasOwn(value, "joins"))
    return isSplitResolutionPiece(value);
  return isSplitResolutionPiece({
    ...value,
    joins: readVersionOneJoins(value["joins"])?.joins
  });
};
var revisionCutAttributes = (element, spans) => {
  const cuts = [];
  for (const [name, span] of spans) {
    const attribute = getLocalName(name);
    if (attribute !== "resolutionJoins" && attribute !== "splitResolutionJoins" || resolveAttributeNamespaceUri(element, name) !== FOLIO_REVIEW_HISTORY_NAMESPACE)
      continue;
    const encoded = element.attributes?.[name];
    if (typeof encoded === "string")
      cuts.push({
        ...span,
        split: attribute === "splitResolutionJoins",
        encoded
      });
  }
  return cuts;
};
var cutKey = ({ depth, blockers }) => JSON.stringify([depth, blockers]);
var remintedDeferredCutEdits = (revisions) => {
  if (!revisions.some(({ previousId, revisionId }) => previousId !== revisionId))
    return [];
  const decodedCuts = revisions.flatMap(({ cuts, previousId, revisionId }) => cuts.flatMap((cut) => {
    const decoded = decodeProvenance(cut.encoded, cut.split ? isSplitPieceOf : isStoredJoinsOf);
    if (decoded.status !== "read" || !record(decoded.value))
      return [];
    const value = decoded.value;
    const joins = cut.split ? value["joins"] : value;
    if (!record(joins) || !deferredRemovals(joins["deferredRemove"]))
      return [];
    return [
      {
        cut,
        value,
        joins,
        deferred: joins["deferredRemove"],
        version: decoded.version,
        previousId,
        revisionId
      }
    ];
  }));
  const holdersByCut = new Map;
  for (const { deferred, previousId, revisionId } of decodedCuts) {
    for (const group of deferred) {
      if (!group.blockers.includes(previousId))
        continue;
      const key = cutKey(group);
      const holders = holdersByCut.get(key) ?? new Map;
      const ids = holders.get(previousId) ?? new Set;
      ids.add(revisionId);
      holders.set(previousId, ids);
      holdersByCut.set(key, holders);
    }
  }
  return decodedCuts.flatMap(({ cut, value, joins, deferred, version }) => {
    let changed = false;
    const deferredRemove = deferred.map((group) => {
      const holders = holdersByCut.get(cutKey(group));
      const blockers = group.blockers.flatMap((id) => {
        const ids = holders?.get(id);
        if (ids === undefined || ids.size === 1 && ids.has(id))
          return [id];
        changed = true;
        return [...ids];
      });
      return { ...group, blockers };
    });
    if (!changed)
      return [];
    const rebound = { ...joins, deferredRemove };
    return [
      {
        start: cut.start,
        end: cut.end,
        newXml: escapeXmlAttribute(JSON.stringify({
          version,
          value: cut.split ? { ...value, joins: rebound } : rebound
        }))
      }
    ];
  });
};
var parseSplitResolutionPiece = (node) => {
  const decoded = decodeAttribute(node, "splitResolutionJoins", isSplitPieceOf);
  if (decoded === undefined)
    return;
  const { value, version } = decoded;
  if (!record(value) || !Object.hasOwn(value, "joins")) {
    if (!isSplitResolutionPiece(value))
      return panic("A decoded split piece has its version's shape.");
    return value;
  }
  const piece = { ...value, joins: modelJoins(value["joins"], version) };
  if (!isSplitResolutionPiece(piece) || piece.joins === undefined)
    return panic("A decoded split piece has its version's shape.");
  return { ...piece, joins: withEnclosingKept(piece.joins, node) };
};
var serializeSplitResolutionPiece = (value) => serializeAttribute({
  attribute: "splitResolutionJoins",
  value: value.joins === undefined ? value : { ...value, joins: storedJoins(value.joins) },
  valid: isSplitResolutionPiece
}) + serializeEnclosing(value.joins);
var isRevisionId = (value) => natural(value) && value <= MAX_REVISION_ID;
var parseParagraphPropertyChangeOwner = (node) => {
  const resolvesWith = parseAttribute({
    node,
    attribute: "resolvesWith",
    valid: isRevisionId
  });
  return resolvesWith === undefined ? {} : { resolvesWith };
};
var serializeParagraphPropertyChangeOwner = (change) => serializeAttribute({
  attribute: "resolvesWith",
  value: change.resolvesWith,
  valid: isRevisionId
});
var TABLE_GEOMETRY_CHANGE = "tableGeometryChange";
var validIdentityHandoffs = (value, valid) => {
  if (value === undefined)
    return true;
  if (!Array.isArray(value) || value.length === 0)
    return false;
  const authored = new Set;
  const temporary = new Set;
  for (const pair of value) {
    if (!Array.isArray(pair) || pair.length !== 2)
      return false;
    const [source, destination] = pair;
    if (typeof source !== "number" || typeof destination !== "number" || !valid(source, destination) || source === destination || authored.has(source) || temporary.has(destination))
      return false;
    authored.add(source);
    temporary.add(destination);
  }
  return [...authored].every((source) => !temporary.has(source));
};
var validControlHandoff = (source, destination) => Number.isInteger(source) && source >= -MAX_REVISION_ID - 1 && source <= MAX_REVISION_ID && isRevisionId(destination);
var validPictureId = (id) => Number.isInteger(id) && id > 0 && id <= MAX_TABLE_PICTURE_ID;
var validPictureHandoff = (source, destination) => validPictureId(source) && validPictureId(destination);
var validRevisionHandoff = (source, destination) => isRevisionId(source) && isRevisionId(destination);
var validMoveRangeHandoffs = (value) => {
  if (value === undefined)
    return true;
  if (!Array.isArray(value) || value.length === 0)
    return false;
  const ids = new Set;
  const names = new Set;
  for (const pair of value) {
    if (!Array.isArray(pair) || pair.length !== 2)
      return false;
    for (const range of pair) {
      if (!record(range))
        return false;
      const { fromRange, toRange, name } = range;
      if (!isRevisionId(fromRange) || !isRevisionId(toRange) || fromRange === toRange || typeof name !== "string" || name.length === 0 || ids.has(fromRange) || ids.has(toRange) || names.has(name))
        return false;
      ids.add(fromRange);
      ids.add(toRange);
      names.add(name);
    }
  }
  return true;
};
var validBookmarkHandoffs = (value) => {
  if (value === undefined)
    return true;
  if (!Array.isArray(value) || value.length === 0)
    return false;
  const ids = new Set;
  const names = new Set;
  for (const pair of value) {
    if (!Array.isArray(pair) || pair.length !== 2)
      return false;
    for (const bookmark of pair) {
      if (!record(bookmark))
        return false;
      const { id, name } = bookmark;
      if (!isRevisionId(id) || typeof name !== "string" || name.length === 0)
        return false;
      const key = name.toLowerCase();
      if (ids.has(id) || names.has(key))
        return false;
      ids.add(id);
      names.add(key);
    }
  }
  return true;
};
var isTableMove = (value) => record(value) && typeof value["source"] === "string" && typeof value["destination"] === "string" && isRevisionId(value["destinationMark"]) && (value["kind"] === "empty" && value["controls"] === undefined && value["pictures"] === undefined && value["bookmarks"] === undefined || value["kind"] === undefined && isRevisionId(value["fromRevision"]) && isRevisionId(value["toRevision"]) && isRevisionId(value["fromRange"]) && isRevisionId(value["toRange"]) && validIdentityHandoffs(value["controls"], validControlHandoff) && validIdentityHandoffs(value["pictures"], validPictureHandoff) && validBookmarkHandoffs(value["bookmarks"]));
var isNestedTableMove = (value) => {
  if (!record(value))
    return false;
  const rows = value["rows"];
  const paragraphs = value["paragraphs"];
  const omittedTable = value["omittedTable"];
  return Array.isArray(rows) && rows.every(isRevisionId) && new Set(rows).size === rows.length && Array.isArray(paragraphs) && (omittedTable === undefined ? rows.length > 0 || paragraphs.length > 0 : rows.length === 0 && paragraphs.length === 0 && Array.isArray(omittedTable) && omittedTable.length === 2 && omittedTable.every(isRevisionId) && omittedTable[0] !== omittedTable[1]) && paragraphs.every((pair) => Array.isArray(pair) && pair.length === 2 && pair.every((id) => typeof id === "string" && /^[\da-f]{8}$/iu.test(id))) && validIdentityHandoffs(value["revisions"], validRevisionHandoff) && validMoveRangeHandoffs(value["moveRanges"]) && validBookmarkHandoffs(value["bookmarks"]) && validIdentityHandoffs(value["controls"], validControlHandoff) && validIdentityHandoffs(value["pictures"], validPictureHandoff);
};
var validReplacementMoves = (value) => {
  if (value === undefined)
    return true;
  if (!Array.isArray(value) || !validMoveRangeHandoffs(value))
    return false;
  const revisions = new Set;
  for (const pair of value) {
    if (!Array.isArray(pair) || pair.length !== 2)
      return false;
    for (const move of pair) {
      if (!record(move))
        return false;
      for (const id of [move["fromRevision"], move["toRevision"]]) {
        if (!isRevisionId(id) || revisions.has(id))
          return false;
        revisions.add(id);
      }
    }
  }
  return true;
};
var validSharedMove = (value) => {
  if (value === undefined)
    return true;
  if (!record(value) || value["kind"] !== "moveFrom" && value["kind"] !== "moveTo")
    return false;
  const authored = value["authored"];
  const copyRevision = value["copyRevision"];
  return record(authored) && isRevisionId(authored["fromRange"]) && isRevisionId(authored["toRange"]) && authored["fromRange"] !== authored["toRange"] && typeof authored["name"] === "string" && authored["name"].length > 0 && isRevisionId(authored["fromRevision"]) && isRevisionId(authored["toRevision"]) && isRevisionId(copyRevision) && new Set([authored["fromRevision"], authored["toRevision"], copyRevision]).size === 3;
};
var isCellReplacement = (value) => record(value) && isRevisionId(value["insertion"]) && Array.isArray(value["deletions"]) && value["deletions"].length >= 2 && value["deletions"].every(isRevisionId) && new Set(value["deletions"]).size === value["deletions"].length && !value["deletions"].includes(value["insertion"]) && Array.isArray(value["paragraphs"]) && value["paragraphs"].length > 0 && value["paragraphs"].every((pair) => Array.isArray(pair) && pair.length === 2 && pair.every((id) => typeof id === "string" && /^[\da-f]{8}$/iu.test(id))) && validIdentityHandoffs(value["controls"], validControlHandoff) && validBookmarkHandoffs(value["bookmarks"]) && (value["sharedMoves"] === undefined || Array.isArray(value["sharedMoves"]) && value["sharedMoves"].length === 1 && value["sharedMoves"].every(validSharedMove) && value["moves"] === undefined) && validReplacementMoves(value["moves"]);
var isTableGeometryChange = (value) => {
  if (!record(value) || value["type"] !== "deleteColumn" && value["type"] !== "mergeCells" || Object.keys(value).some((key) => key !== "type" && key !== "revisionIds" && (value["type"] !== "mergeCells" || key !== "moves" && key !== "nestedMoves" && key !== "emptyOwner" && key !== "replacement")))
    return false;
  const ids = value["revisionIds"];
  const moves = value["moves"];
  const nestedMoves = value["nestedMoves"];
  const emptyOwner = value["emptyOwner"];
  const replacement = value["replacement"];
  return Array.isArray(ids) && ids.length > 0 && ids.every(isRevisionId) && new Set(ids).size === ids.length && (moves === undefined || value["type"] === "mergeCells" && Array.isArray(moves) && moves.every(isTableMove)) && (nestedMoves === undefined || value["type"] === "mergeCells" && Array.isArray(nestedMoves) && nestedMoves.every(isNestedTableMove) && JSON.stringify(value).length <= MAX_TABLE_GEOMETRY_HISTORY_LENGTH) && (emptyOwner === undefined || value["type"] === "mergeCells" && typeof emptyOwner === "string") && (replacement === undefined || value["type"] === "mergeCells" && moves === undefined && nestedMoves === undefined && emptyOwner === undefined && isCellReplacement(replacement) && JSON.stringify(value).length <= MAX_TABLE_GEOMETRY_HISTORY_LENGTH);
};
var parseTableGeometryChange = (node) => {
  const geometryChange = parseAttribute({
    node,
    attribute: TABLE_GEOMETRY_CHANGE,
    valid: isTableGeometryChange
  });
  return geometryChange === undefined ? {} : { geometryChange };
};
var serializeTableGeometryChange = (change) => serializeAttribute({
  attribute: TABLE_GEOMETRY_CHANGE,
  value: change.geometryChange,
  valid: isTableGeometryChange
});
var PROVENANCE_VALUE_SHAPES = {
  resolutionJoins: isStoredJoinsOf,
  boundaryJoins: isBoundaryJoins,
  [PARAGRAPH_MARK_FIELDS.resolutionJoin.attribute]: isEncodedParagraphMarkResolutionJoin,
  copyOriginAncestors: isCopyOriginAncestors,
  keptCut: isStoredKeptCut,
  splitResolutionJoins: isSplitPieceOf,
  [ENCLOSING_ATTRIBUTE]: enclosingHandoffs,
  [PARAGRAPH_MARK_FIELDS.survivor.attribute]: isParagraphMarkSurvivor,
  [PARAGRAPH_MARK_FIELDS.splitDate.attribute]: isParagraphMarkSplitDate,
  [PARAGRAPH_MARK_FIELDS.handsOverProperties.attribute]: isParagraphMarkPropertyHandoff,
  [PARAGRAPH_MARK_FIELDS.joinsPastTables.attribute]: isParagraphMarkJoinPastTables,
  [PARAGRAPH_MARK_FIELDS.awaitsFollower.attribute]: isParagraphMarkFollowerWait,
  [PARAGRAPH_MARK_FIELDS.emptiedCutPiece.attribute]: isParagraphMarkEmptiedCutPiece,
  resolvesWith: isRevisionId,
  [TABLE_GEOMETRY_CHANGE]: isTableGeometryChange
};
var reviewProvenanceIssue = (attribute, encoded) => {
  const shape = PROVENANCE_VALUE_SHAPES[attribute];
  if (shape === undefined)
    return;
  const decoded = decodeProvenance(encoded, shape);
  return decoded.status === "dropped" ? decoded.reason : undefined;
};
export {
  REVIEW_HISTORY_VERSION,
  ReviewResolutionProvenanceError,
  isBoundaryJoins,
  isParagraphMarkResolutionJoin,
  isResolutionJoins,
  isSplitResolutionPiece,
  legacyKeptCutPiece,
  paragraphMarkResolutionJoinAttributes,
  parseBoundaryJoins,
  parseCopyOriginAncestors,
  parseKeptCut,
  parseParagraphMarkResolutionJoin,
  parseParagraphPropertyChangeOwner,
  parseResolutionJoins,
  parseSplitResolutionPiece,
  parseTableGeometryChange,
  remintedDeferredCutEdits,
  reviewProvenanceIssue,
  revisionCutAttributes,
  serializeBoundaryJoins,
  serializeCopyOriginAncestors,
  serializeKeptCut,
  serializeParagraphMarkResolutionJoin,
  serializeParagraphPropertyChangeOwner,
  serializeResolutionJoins,
  serializeSplitResolutionPiece,
  serializeTableGeometryChange,
  versionOneKeptMarkers
};
