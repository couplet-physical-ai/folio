// src/docx/paraIdRangeNormalization.ts
import { deterministicHexId } from "../utils/hexId.js";
var MAX_PARA_ID_EXCLUSIVE = 2147483648;
var PARA_ID_ATTRIBUTE = /\b(w|w14|w15|w16cid):(paraId|paraIdParent|textId)=(?<quote>["'])([0-9A-Fa-f]{8})\k<quote>/gu;
var PARA_ID_CANDIDATE = /\b(?:w|w14|w15|w16cid):(?:paraId|paraIdParent|textId)=/u;
var paraIdInRange = (value) => Number.parseInt(value, 16) < MAX_PARA_ID_EXCLUSIVE ? value : deterministicHexId(value);
var normalizeParaIdRangeInXmlParts = (parts) => {
  const normalized = new Map(parts);
  for (const [path, xml] of parts) {
    if (!PARA_ID_CANDIDATE.test(xml)) {
      continue;
    }
    const rewritten = xml.replaceAll(PARA_ID_ATTRIBUTE, (whole, prefix, name, quote, value) => {
      const replacement = paraIdInRange(value);
      return replacement === value ? whole : `${prefix}:${name}=${quote}${replacement}${quote}`;
    });
    if (rewritten !== xml) {
      normalized.set(path, rewritten);
    }
  }
  return normalized;
};
export {
  normalizeParaIdRangeInXmlParts,
  paraIdInRange
};
