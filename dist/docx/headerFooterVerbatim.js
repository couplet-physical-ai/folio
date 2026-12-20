// src/docx/headerFooterVerbatim.ts
import { panic, Result } from "better-result";
import { canonicalJson } from "../utils/canonicalJson.js";
var fingerprintBaselines = new WeakMap;
var readFingerprint = (hf) => {
  const fingerprint = hf.verbatimFingerprint;
  if (!fingerprint)
    return;
  const cached = fingerprintBaselines.get(hf);
  if (cached?.fingerprint === fingerprint)
    return cached.value;
  const parsed = Result.try(() => JSON.parse(fingerprint));
  const value = parsed.isOk() ? parsed.value : undefined;
  fingerprintBaselines.set(hf, { fingerprint, value });
  return value;
};
var BASELINE_HANDLE = /* @__PURE__ */ Symbol("package-source-baseline");
var contentBaselines = new WeakMap;
var captureContentBaseline = (hf) => {
  const fingerprint = hf.verbatimFingerprint;
  if (fingerprint === undefined)
    return;
  const handle = {};
  const content = structuredClone(hf.content);
  contentBaselines.set(handle, {
    type: "headerFooter",
    fingerprint,
    xml: hf.verbatimXml,
    contentFingerprint: canonicalJson(content),
    content
  });
  Object.defineProperty(hf, BASELINE_HANDLE, {
    value: handle,
    enumerable: true,
    configurable: true
  });
};
var packageBaselines = new WeakMap;
var captureHeaderFooterPackageBaselines = (document) => {
  if (!document.originalBuffer)
    return;
  const handles = new Map;
  for (const parts of [document.package.headers, document.package.footers]) {
    for (const hf of parts?.values() ?? []) {
      if (!(BASELINE_HANDLE in hf) || typeof hf[BASELINE_HANDLE] !== "object" || hf[BASELINE_HANDLE] === null || hf.verbatimFingerprint === undefined || hf.verbatimXml === undefined)
        continue;
      const bySource = handles.get(hf.verbatimFingerprint) ?? new Map;
      bySource.set(hf.verbatimXml, hf[BASELINE_HANDLE]);
      handles.set(hf.verbatimFingerprint, bySource);
    }
  }
  packageBaselines.set(document.originalBuffer, handles);
};
var copyHeaderFooterBaselineHandles = (target, source) => {
  const sourceBody = source.package.document;
  if (BASELINE_HANDLE in sourceBody)
    Object.defineProperty(target.package.document, BASELINE_HANDLE, {
      value: sourceBody[BASELINE_HANDLE],
      enumerable: true,
      configurable: true
    });
  for (const kind of ["headers", "footers"]) {
    const targets = target.package[kind];
    for (const [rId, sourcePart] of source.package[kind] ?? []) {
      if (!(BASELINE_HANDLE in sourcePart))
        continue;
      const targetPart = targets?.get(rId);
      if (!targetPart)
        continue;
      Object.defineProperty(targetPart, BASELINE_HANDLE, {
        value: sourcePart[BASELINE_HANDLE],
        enumerable: true,
        configurable: true
      });
    }
  }
};
var copyHeaderFooterPackageBaselines = (target, source) => {
  if (!target.originalBuffer || !source.originalBuffer)
    return;
  const baselines = packageBaselines.get(source.originalBuffer);
  if (baselines)
    packageBaselines.set(target.originalBuffer, baselines);
};
var getHeaderFooterSourceBaseline = (hf, originalBuffer) => {
  let handle;
  if (BASELINE_HANDLE in hf)
    handle = hf[BASELINE_HANDLE];
  else if (originalBuffer && hf.verbatimFingerprint !== undefined && hf.verbatimXml !== undefined)
    handle = packageBaselines.get(originalBuffer)?.get(hf.verbatimFingerprint)?.get(hf.verbatimXml);
  if (handle === undefined && !(BASELINE_HANDLE in hf))
    return { type: "missing" };
  if (typeof handle !== "object" || handle === null)
    return { type: "mismatch" };
  const baseline = contentBaselines.get(handle);
  if (!baseline || baseline.type !== "headerFooter" || baseline.fingerprint !== hf.verbatimFingerprint || baseline.xml !== hf.verbatimXml || baseline.contentFingerprint !== canonicalJson(baseline.content))
    return { type: "mismatch" };
  return { type: "captured", content: baseline.content };
};
var canReplayHeaderFooterBlocks = (hf, baselineContent) => {
  if (hf.rawWatermarkXml !== undefined) {
    const index = hf.watermarkBlockIndex;
    if (index === undefined || !Number.isInteger(index) || index < 0 || index >= baselineContent.length || baselineContent.length !== hf.content.length || canonicalJson(baselineContent.at(index)) !== canonicalJson(hf.content.at(index)))
      return false;
  }
  const baseline = readFingerprint(hf);
  if (baseline === null || typeof baseline !== "object" || !("type" in baseline) || baseline.type !== hf.type)
    return false;
  return canonicalJson({
    watermark: "watermark" in baseline ? baseline.watermark : undefined,
    watermarkBlockIndex: "watermarkBlockIndex" in baseline ? baseline.watermarkBlockIndex : undefined,
    rawWatermarkXml: "rawWatermarkXml" in baseline ? baseline.rawWatermarkXml : undefined
  }) === canonicalJson({
    watermark: hf.watermark,
    watermarkBlockIndex: hf.watermarkBlockIndex,
    rawWatermarkXml: hf.rawWatermarkXml
  });
};
var headerFooterSerializationFingerprint = (hf) => JSON.stringify({
  type: hf.type,
  content: hf.content,
  watermark: hf.watermark,
  watermarkBlockIndex: hf.watermarkBlockIndex,
  rawWatermarkXml: hf.rawWatermarkXml
});
var getHeaderFooterVerbatimXml = (hf) => hf.verbatimXml;
var canReplayHeaderFooterVerbatim = (hf) => {
  const ext = hf;
  if (!ext.verbatimXml || !ext.verbatimFingerprint) {
    return false;
  }
  return canonicalJson(readFingerprint(hf)) === canonicalJson({
    type: hf.type,
    content: hf.content,
    watermark: hf.watermark,
    watermarkBlockIndex: hf.watermarkBlockIndex,
    rawWatermarkXml: hf.rawWatermarkXml
  });
};
var assignHeaderFooterVerbatimXml = (hf, xml) => {
  const ext = hf;
  ext.verbatimXml = xml;
  ext.verbatimFingerprint = headerFooterSerializationFingerprint(hf);
  captureContentBaseline(hf);
};
var refreshHeaderFooterVerbatimFingerprint = (hf) => {
  const ext = hf;
  if (!ext.verbatimXml) {
    return;
  }
  ext.verbatimFingerprint = headerFooterSerializationFingerprint(hf);
  captureContentBaseline(hf);
};
var clearHeaderFooterVerbatimXml = (hf) => {
  const ext = hf;
  delete ext.verbatimXml;
  delete ext.verbatimFingerprint;
  Reflect.deleteProperty(hf, BASELINE_HANDLE);
};
var freezeSourceStyles = (value, visited = new WeakSet) => {
  if (typeof value !== "object" || value === null || visited.has(value))
    return;
  visited.add(value);
  for (const child of Object.values(value))
    freezeSourceStyles(child, visited);
  Object.freeze(value);
};
var captureDocumentSourceBaseline = (document, xml, sourceBody = "copy") => {
  const handle = {};
  const resourceStyles = structuredClone(document.package.styles);
  freezeSourceStyles(resourceStyles);
  const styleIds = new Set(resourceStyles?.styles.map(({ styleId }) => styleId));
  const numberingIds = {
    nums: new Set(document.package.numbering?.nums.map(({ numId }) => numId)),
    abstractNums: new Set(document.package.numbering?.abstractNums.map(({ abstractNumId }) => abstractNumId))
  };
  if (xml === undefined) {
    contentBaselines.set(handle, {
      type: "body",
      kind: "noMainPart",
      resourceStyles,
      styleIds,
      numberingIds
    });
  } else {
    contentBaselines.set(handle, {
      type: "body",
      kind: "mainPart",
      fingerprint: { type: "pending" },
      xml,
      body: sourceBody === "itself" ? document.package.document : structuredClone(document.package.document),
      resourceStyles,
      styleIds,
      numberingIds,
      resourceRelationships: structuredClone(document.package.relationships),
      resourceMedia: new Map([...document.package.media ?? []].map(([path, media]) => [
        path,
        { data: media.data, mimeType: media.mimeType }
      ]))
    });
  }
  Object.defineProperty(document.package.document, BASELINE_HANDLE, {
    value: handle,
    enumerable: true,
    configurable: true
  });
  if (document.originalBuffer) {
    const registry = packageBaselines.get(document.originalBuffer) ?? new Map;
    registry.set("word/document.xml", new Map([["body", handle]]));
    packageBaselines.set(document.originalBuffer, registry);
  }
};
var readDocumentSourceCapture = (document) => {
  const body = document.package.document;
  const handle = BASELINE_HANDLE in body ? body[BASELINE_HANDLE] : document.originalBuffer && packageBaselines.get(document.originalBuffer)?.get("word/document.xml")?.get("body");
  if (handle === undefined)
    return { type: "missing" };
  if (typeof handle !== "object" || handle === null)
    return { type: "mismatch" };
  const baseline = contentBaselines.get(handle);
  if (!baseline || baseline.type !== "body")
    return { type: "mismatch" };
  return { type: "captured", baseline };
};
var getDocumentSourceNumberingIds = (document) => {
  const source = readDocumentSourceCapture(document);
  return source.type === "captured" ? source.baseline.numberingIds : undefined;
};
var getDocumentSourceStyles = (document, liveStyles) => {
  const source = readDocumentSourceCapture(document);
  if (source.type !== "captured")
    return source;
  const additions = liveStyles?.styles.filter(({ styleId }) => !source.baseline.styleIds.has(styleId)) ?? [];
  return {
    type: "captured",
    styles: source.baseline.resourceStyles,
    additions
  };
};
var getDocumentSourceBaseline = (document) => {
  const source = readDocumentSourceCapture(document);
  if (source.type !== "captured")
    return source;
  const { baseline } = source;
  switch (baseline.kind) {
    case "noMainPart":
      return { type: "missing" };
    case "mainPart":
      break;
    default: {
      const unreachable = baseline;
      return panic(`Unexpected document source capture: ${JSON.stringify(unreachable)}`);
    }
  }
  const fingerprint = JSON.stringify(baseline.body);
  if (baseline.fingerprint.type === "pending")
    baseline.fingerprint = { type: "captured", value: fingerprint };
  if (baseline.fingerprint.value !== fingerprint)
    return { type: "mismatch" };
  return {
    type: "captured",
    body: baseline.body,
    xml: baseline.xml,
    fingerprint,
    resourceStyles: baseline.resourceStyles,
    resourceRelationships: baseline.resourceRelationships,
    resourceMedia: baseline.resourceMedia
  };
};
export {
  assignHeaderFooterVerbatimXml,
  canReplayHeaderFooterBlocks,
  canReplayHeaderFooterVerbatim,
  captureDocumentSourceBaseline,
  captureHeaderFooterPackageBaselines,
  clearHeaderFooterVerbatimXml,
  copyHeaderFooterBaselineHandles,
  copyHeaderFooterPackageBaselines,
  getDocumentSourceBaseline,
  getDocumentSourceNumberingIds,
  getDocumentSourceStyles,
  getHeaderFooterSourceBaseline,
  getHeaderFooterVerbatimXml,
  refreshHeaderFooterVerbatimFingerprint
};
