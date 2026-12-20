// src/docx/canonicalStoryRepack.ts
import { withTrackedSectionEndpointRemoval } from "../internal/sectionEndpointResolution.js";
import { withSectionReferenceResolution } from "../internal/sectionReferenceResolution.js";
import { encodeUtf8 } from "../utils/textEncoding.js";
import {
  readDocumentSectionFacts
} from "./documentSectionFacts.js";
import { readPackageForSave } from "./mainDocumentPart.js";
import { parseDocx } from "./parser.js";
import { assertSectionCarriersMatchModel } from "./rezip.js";
import { serializeDocument } from "./serializer/documentSerializer.js";
var referenceKey = ({ element, type, rId }) => `${element}:${type}:${rId}`;
var xmlFingerprint = async (xml) => {
  const digest = await crypto.subtle.digest("SHA-256", encodeUtf8(xml));
  let fingerprint = "";
  for (const byte of new Uint8Array(digest))
    fingerprint += byte.toString(16).padStart(2, "0");
  return fingerprint;
};
var repackWithCanonicalStoryRemovals = async ({
  document,
  repack
}) => {
  const originalBuffer = document.originalBuffer;
  if (!originalBuffer)
    return repack();
  const zip = await readPackageForSave(originalBuffer);
  const xml = await zip.entry("word/document.xml")?.text();
  if (!xml)
    return repack();
  const before = readDocumentSectionFacts(xml);
  const serializedXml = serializeDocument(document);
  const after = readDocumentSectionFacts(serializedXml);
  const remaining = new Map;
  for (const reference of after.headerFooterReferences) {
    const key = referenceKey(reference);
    remaining.set(key, (remaining.get(key) ?? 0) + 1);
  }
  const removedReferences = [];
  for (const reference of before.headerFooterReferences) {
    const key = referenceKey(reference);
    const count = remaining.get(key) ?? 0;
    if (count > 0) {
      remaining.set(key, count - 1);
      continue;
    }
    removedReferences.push({
      part: reference.element === "headerReference" ? "header" : "footer",
      type: reference.type,
      relationshipId: reference.rId
    });
  }
  return withSectionReferenceResolution({
    document,
    removedReferences,
    repack: async () => {
      if (after.sectionCount >= before.sectionCount)
        return repack();
      const baseline = await parseDocx(originalBuffer, { preloadFonts: false });
      const baselineXml = serializeDocument(baseline);
      const baselineFacts = readDocumentSectionFacts(baselineXml);
      if (baselineFacts.sectionCount !== before.sectionCount)
        return repack();
      assertSectionCarriersMatchModel({
        doc: baseline,
        serializedSectionCount: baselineFacts.sectionCount
      });
      return withTrackedSectionEndpointRemoval({
        document,
        resolution: {
          type: "tracked-section-endpoint-removal",
          sourceParagraphEndpointCount: before.sectionCount,
          expectedParagraphEndpointCount: after.sectionCount,
          sourceEndpointFingerprint: await xmlFingerprint(baselineXml),
          expectedEndpointFingerprint: await xmlFingerprint(serializedXml),
          removedReferences
        },
        repack
      });
    }
  });
};
export {
  repackWithCanonicalStoryRemovals
};
