// src/docx/ensureUniqueRevisionIds.ts
import { scanStreamingXmlElements } from "@stll/docx-core/xml";
import { readDocxZip } from "@stll/docx-core/zip";
import {
  remintedDeferredCutEdits,
  revisionCutAttributes
} from "./reviewResolutionProvenance.js";
import { spliceXml } from "./selectiveXmlPatch.js";
import {
  getLocalName,
  getNamespaceUri,
  resolveAttributeNamespaceUri,
  WORDPROCESSINGML_NAMESPACE_URIS
} from "./xmlParser.js";
var MC_NAMESPACE_URI = "http://schemas.openxmlformats.org/markup-compatibility/2006";
var DIGITAL_SIGNATURE_PART_PREFIX = "_xmlsignatures/";
var STORY_PART_PATTERN = /^word\/.+\.xml$/iu;
var REVISION_RECORDS = new Set([
  "ins",
  "del",
  "moveFrom",
  "moveTo",
  "rPrChange",
  "pPrChange",
  "sectPrChange",
  "tblPrChange",
  "tblPrExChange",
  "tblGridChange",
  "trPrChange",
  "tcPrChange",
  "cellIns",
  "cellDel",
  "cellMerge",
  "numberingChange"
]);
var revisionIdsIn = (xml) => {
  const out = [];
  const fallbacks = new WeakSet;
  const scanned = scanStreamingXmlElements(xml, ({ element, attributeValueSpans, parent }) => {
    const localName = getLocalName(element.name ?? "");
    const inFallback = parent !== undefined && fallbacks.has(parent) || localName === "Fallback" && getNamespaceUri(element) === MC_NAMESPACE_URI;
    if (inFallback)
      fallbacks.add(element);
    if (!REVISION_RECORDS.has(localName) || !WORDPROCESSINGML_NAMESPACE_URIS.has(getNamespaceUri(element) ?? ""))
      return;
    for (const [name, span] of attributeValueSpans) {
      if (getLocalName(name) !== "id" || !WORDPROCESSINGML_NAMESPACE_URIS.has(resolveAttributeNamespaceUri(element, name) ?? ""))
        continue;
      const value = Number(element.attributes?.[name]);
      if (!Number.isInteger(value))
        continue;
      out.push({
        start: span.start,
        end: span.end,
        value,
        inFallback,
        cuts: revisionCutAttributes(element, attributeValueSpans)
      });
      break;
    }
  });
  return scanned.status === "scanned" ? out : undefined;
};
var REVISION_RECORD_TAG = new RegExp(`<(?:[^\\s/>:]+:)?(?:${[...REVISION_RECORDS].join("|")})[\\s/>]`, "u");
var storyPartsInOrder = (paths) => [...paths].filter((path) => STORY_PART_PATTERN.test(path)).sort((a, b) => {
  const body = (path) => path.toLowerCase() === "word/document.xml" ? 0 : 1;
  return body(a) - body(b) || a.localeCompare(b);
});
var uniqueRevisionIdUpdates = (partTexts) => {
  const ids = new Map;
  const taken = new Set;
  for (const path of storyPartsInOrder(partTexts.keys())) {
    const xml = partTexts.get(path);
    if (!REVISION_RECORD_TAG.test(xml))
      continue;
    const found = revisionIdsIn(xml);
    if (found === undefined)
      return;
    if (found.length === 0)
      continue;
    ids.set(path, found);
    for (const { value } of found)
      taken.add(value);
  }
  let next = 1;
  const fresh = () => {
    while (taken.has(next))
      next += 1;
    taken.add(next);
    return next;
  };
  const seen = new Set;
  const updates = new Map;
  let reminted = 0;
  for (const [path, found] of ids) {
    const edits = [];
    const revisions = [];
    for (const { start, end, value, inFallback, cuts } of found) {
      if (inFallback)
        continue;
      const revisionId = seen.has(value) ? fresh() : value;
      seen.add(value);
      if (revisionId !== value)
        edits.push({ start, end, newXml: String(revisionId) });
      if (cuts.length > 0)
        revisions.push({ cuts, previousId: value, revisionId });
    }
    const remintedInPart = edits.length;
    if (remintedInPart === 0)
      continue;
    for (const edit of remintedDeferredCutEdits(revisions))
      edits.push(edit);
    const patched = spliceXml(partTexts.get(path), edits);
    if (patched === null)
      continue;
    updates.set(path, patched);
    reminted += remintedInPart;
  }
  return { updates, reminted, ids: taken };
};
var ensureUniqueRevisionIds = async (docx) => {
  const zip = await readDocxZip(docx);
  const entries = zip.entries();
  if (entries.some(({ path }) => path.toLowerCase().startsWith(DIGITAL_SIGNATURE_PART_PREFIX)))
    return { docx, reminted: 0 };
  const texts = new Map;
  for (const path of storyPartsInOrder(entries.map((entry) => entry.path))) {
    const xml = await zip.entry(path)?.text();
    if (xml !== undefined)
      texts.set(path, xml);
  }
  const found = uniqueRevisionIdUpdates(texts);
  if (found === undefined || found.reminted === 0)
    return { docx, reminted: 0 };
  for (const [path, patched] of found.updates) {
    const source = zip.entry(path);
    zip.set(path, patched, source ? { modified: source.modified } : {});
  }
  return { docx: await zip.generate({ level: 6 }), reminted: found.reminted };
};
export {
  ensureUniqueRevisionIds,
  uniqueRevisionIdUpdates
};
