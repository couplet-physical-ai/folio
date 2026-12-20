// src/docx/ensureUniqueControlIds.ts
import { scanStreamingXmlElements } from "@stll/docx-core/xml";
import { readDocxZip } from "@stll/docx-core/zip";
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
var isWordprocessing = (element, localName) => getLocalName(element.name ?? "") === localName && WORDPROCESSINGML_NAMESPACE_URIS.has(getNamespaceUri(element) ?? "");
var controlIdsIn = (xml) => {
  const out = [];
  const fallbacks = new WeakSet;
  const scanned = scanStreamingXmlElements(xml, ({ element, attributeValueSpans, parent }) => {
    const inFallback = parent !== undefined && fallbacks.has(parent) || getLocalName(element.name ?? "") === "Fallback" && getNamespaceUri(element) === MC_NAMESPACE_URI;
    if (inFallback)
      fallbacks.add(element);
    if (parent === undefined || !isWordprocessing(element, "id") || !isWordprocessing(parent, "sdtPr"))
      return;
    for (const [name, span] of attributeValueSpans) {
      if (getLocalName(name) !== "val" || !WORDPROCESSINGML_NAMESPACE_URIS.has(resolveAttributeNamespaceUri(element, name) ?? ""))
        continue;
      const value = Number(element.attributes?.[name]);
      if (Number.isInteger(value))
        out.push({ start: span.start, end: span.end, value, inFallback });
    }
  });
  return scanned.status === "scanned" ? out : undefined;
};
var storyPartsInOrder = (paths) => [...paths].filter((path) => STORY_PART_PATTERN.test(path)).sort((a, b) => {
  const body = (path) => path.toLowerCase() === "word/document.xml" ? 0 : 1;
  return body(a) - body(b) || a.localeCompare(b);
});
var uniqueControlIdUpdates = (partTexts) => {
  const ids = new Map;
  const taken = new Set;
  for (const path of storyPartsInOrder(partTexts.keys())) {
    const xml = partTexts.get(path);
    if (!xml.includes("sdtPr"))
      continue;
    const found = controlIdsIn(xml);
    if (found === undefined)
      return;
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
    for (const { start, end, value, inFallback } of found) {
      if (inFallback)
        continue;
      if (!seen.has(value)) {
        seen.add(value);
        continue;
      }
      edits.push({ start, end, newXml: String(fresh()) });
    }
    if (edits.length === 0)
      continue;
    const patched = spliceXml(partTexts.get(path), edits);
    if (patched === null)
      continue;
    updates.set(path, patched);
    reminted += edits.length;
  }
  return { updates, reminted };
};
var ensureUniqueControlIds = async (docx) => {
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
  const found = uniqueControlIdUpdates(texts);
  if (found === undefined || found.reminted === 0)
    return { docx, reminted: 0 };
  for (const [path, patched] of found.updates) {
    const source = zip.entry(path);
    zip.set(path, patched, source ? { modified: source.modified } : {});
  }
  return { docx: await zip.generate({ level: 6 }), reminted: found.reminted };
};
export {
  ensureUniqueControlIds,
  uniqueControlIdUpdates
};
