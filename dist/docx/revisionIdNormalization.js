// src/docx/revisionIdNormalization.ts
import { panic, TaggedError } from "better-result";
import {
  rewriteStreamingXmlDecimalAttributes,
  scanStreamingXmlElements
} from "@stll/docx-core/xml";
import {
  assertXmlResourceLimits,
  XmlResourceLimitError
} from "@stll/docx-core/xml/limits";
import {
  parseParagraphMarkResolutionJoin,
  remintedDeferredCutEdits,
  revisionCutAttributes
} from "./reviewResolutionProvenance.js";
import { spliceXml } from "./selectiveXmlPatch.js";
import {
  findAttributeByNamespaceUri,
  getLocalName,
  getNamespaceUri,
  WORDPROCESSINGML_NAMESPACE_URIS
} from "./xmlParser.js";
var RevisionIdCollisionErrorBase = TaggedError("RevisionIdCollisionError");

class RevisionIdCollisionError extends RevisionIdCollisionErrorBase {
}
var REVISION_ELEMENT_NAMES = new Set([
  "cellDel",
  "cellIns",
  "cellMerge",
  "del",
  "ins",
  "moveFrom",
  "moveTo",
  "numberingChange",
  "pPrChange",
  "rPrChange",
  "sectPrChange",
  "tblGridChange",
  "tblPrChange",
  "tblPrExChange",
  "tcPrChange",
  "trPrChange"
]);
var REVISION_ELEMENT_CANDIDATE = new RegExp(`<(?:[^\\s<>/:]+:)?(?:${[...REVISION_ELEMENT_NAMES].join("|")})(?:[\\s/>])`, "u");
var ANNOTATION_ELEMENT_NAMES = new Set([
  "bookmarkEnd",
  "bookmarkStart",
  "comment",
  "commentRangeEnd",
  "commentRangeStart",
  "commentReference",
  "customXmlDelRangeEnd",
  "customXmlDelRangeStart",
  "customXmlInsRangeEnd",
  "customXmlInsRangeStart",
  "customXmlMoveFromRangeEnd",
  "customXmlMoveFromRangeStart",
  "customXmlMoveToRangeEnd",
  "customXmlMoveToRangeStart",
  "moveFromRangeEnd",
  "moveFromRangeStart",
  "moveToRangeEnd",
  "moveToRangeStart",
  "permEnd",
  "permStart"
]);
var ANNOTATION_ELEMENT_CANDIDATE = new RegExp(`<(?:[^\\s<>/:]+:)?(?:${[...ANNOTATION_ELEMENT_NAMES].join("|")})(?:[\\s/>])`, "u");
var ID_KINDS = { revision: "revision", annotation: "annotation" };
var ID_KIND_BY_ELEMENT_NAME = new Map([
  ...[...REVISION_ELEMENT_NAMES].map((name) => [
    name,
    ID_KINDS.revision
  ]),
  ...[...ANNOTATION_ELEMENT_NAMES].map((name) => [
    name,
    ID_KINDS.annotation
  ])
]);
var identifiedElement = (element) => {
  if (!element.name || !WORDPROCESSINGML_NAMESPACE_URIS.has(getNamespaceUri(element) ?? "")) {
    return null;
  }
  const localName = getLocalName(element.name);
  const kind = ID_KIND_BY_ELEMENT_NAME.get(localName);
  if (kind === undefined) {
    return null;
  }
  const attribute = findAttributeByNamespaceUri(element, WORDPROCESSINGML_NAMESPACE_URIS, "id");
  if (!attribute) {
    return null;
  }
  const id = Number(attribute.value);
  return Number.isSafeInteger(id) && id >= 0 ? { kind, name: attribute.name, id } : null;
};
var revisionAttribute = (element) => {
  const identified = identifiedElement(element);
  return identified?.kind === ID_KINDS.revision ? identified : null;
};
var normalizeRevisionIdsInXmlParts = (parts) => {
  const candidates = [...parts].filter(([, xml]) => REVISION_ELEMENT_CANDIDATE.test(xml));
  const occurrencesByPath = new Map;
  const paragraphMarks = new Map;
  const takenOverMarks = new Set;
  const reserved = new Set;
  for (const [path, xml] of candidates) {
    assertXmlResourceLimits({ xml, partPath: path });
    const ids = [];
    const paragraphMarkProperties = new WeakSet;
    const scanned = scanStreamingXmlElements(xml, ({ element, parent }) => {
      if (parent?.name !== undefined && element.name !== undefined && getLocalName(parent.name) === "pPr" && getLocalName(element.name) === "rPr" && WORDPROCESSINGML_NAMESPACE_URIS.has(getNamespaceUri(parent) ?? "") && WORDPROCESSINGML_NAMESPACE_URIS.has(getNamespaceUri(element) ?? ""))
        paragraphMarkProperties.add(element);
      const identified = identifiedElement(element);
      if (identified === null) {
        return null;
      }
      if (identified.kind === ID_KINDS.revision) {
        if (parent !== undefined && paragraphMarkProperties.has(parent)) {
          if (!paragraphMarks.has(identified.id)) {
            paragraphMarks.set(identified.id, { path, ordinal: ids.length });
          }
          const { takenOverMark } = parseParagraphMarkResolutionJoin(element);
          if (takenOverMark !== undefined)
            takenOverMarks.add(takenOverMark);
        }
        ids.push(identified.id);
      }
      reserved.add(identified.id);
      return null;
    });
    if (scanned.status === "unsupported") {
      throw new XmlResourceLimitError({
        message: `Revision-id normalization could not safely scan ${path}`,
        limit: "syntax",
        observed: 0,
        allowed: 0
      });
    }
    occurrencesByPath.set(path, ids);
  }
  const repeatedPaths = new Set;
  const firstSeen = new Set;
  const repeated = new Set;
  for (const [path, ids] of occurrencesByPath) {
    for (const id of ids) {
      if (firstSeen.has(id)) {
        repeatedPaths.add(path);
        repeated.add(id);
      } else {
        firstSeen.add(id);
      }
    }
  }
  const hasPreferredDuplicate = (ids) => ids.some((id) => repeated.has(id) && takenOverMarks.has(id) && paragraphMarks.has(id));
  if (repeatedPaths.size > 0) {
    for (const [path, xml] of parts) {
      if (occurrencesByPath.has(path) || !ANNOTATION_ELEMENT_CANDIDATE.test(xml)) {
        continue;
      }
      assertXmlResourceLimits({ xml, partPath: path });
      const scanned = rewriteStreamingXmlDecimalAttributes(xml, (element) => {
        const identified = identifiedElement(element);
        if (identified !== null) {
          reserved.add(identified.id);
        }
        return null;
      });
      if (scanned.status === "unsupported") {
        throw new XmlResourceLimitError({
          message: `Revision-id normalization could not safely scan ${path}`,
          limit: "syntax",
          observed: 0,
          allowed: 0
        });
      }
    }
  }
  let nextId = 0;
  const allocate = () => {
    while (reserved.has(nextId)) {
      nextId += 1;
    }
    const allocated = nextId;
    reserved.add(allocated);
    nextId += 1;
    return allocated;
  };
  const seen = new Set;
  const normalized = new Map(parts);
  for (const [path, xml] of candidates) {
    const ids = occurrencesByPath.get(path);
    if (!ids) {
      continue;
    }
    const claim = (id) => {
      if (seen.has(id)) {
        throw new RevisionIdCollisionError({
          message: `Revision id ${String(id)} is claimed twice in ${path}`,
          revisionId: id,
          part: path
        });
      }
      seen.add(id);
    };
    if (!repeatedPaths.has(path) && !hasPreferredDuplicate(ids) && ids.every((id) => !seen.has(id))) {
      for (const id of ids) {
        claim(id);
      }
      continue;
    }
    let ordinal = 0;
    const edits = [];
    const revisions = [];
    const scanned = scanStreamingXmlElements(xml, ({ element, attributeValueSpans }) => {
      const attribute = revisionAttribute(element);
      if (attribute === null)
        return;
      const preferred = takenOverMarks.has(attribute.id) ? paragraphMarks.get(attribute.id) : undefined;
      const at = ordinal;
      ordinal += 1;
      const keepsId = !seen.has(attribute.id) && (preferred === undefined || preferred.path === path && preferred.ordinal === at);
      const revisionId = keepsId ? attribute.id : allocate();
      claim(revisionId);
      if (!keepsId) {
        const span = attributeValueSpans.get(attribute.name) ?? panic("A scanned revision id has its source attribute span.");
        edits.push({ ...span, newXml: String(revisionId) });
      }
      const cuts = revisionCutAttributes(element, attributeValueSpans);
      if (cuts.length > 0)
        revisions.push({ cuts, previousId: attribute.id, revisionId });
    });
    const rewritten = scanned.status === "scanned" ? spliceXml(xml, [...edits, ...remintedDeferredCutEdits(revisions)]) : null;
    if (rewritten === null) {
      throw new XmlResourceLimitError({
        message: `Revision-id normalization could not safely rewrite ${path}`,
        limit: "syntax",
        observed: 0,
        allowed: 0
      });
    }
    normalized.set(path, rewritten);
  }
  return normalized;
};
export {
  REVISION_ELEMENT_NAMES,
  RevisionIdCollisionError,
  normalizeRevisionIdsInXmlParts
};
