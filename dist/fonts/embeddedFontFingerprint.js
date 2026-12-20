// src/fonts/embeddedFontFingerprint.ts
import { boundedContentIdentity } from "../utils/boundedContentIdentity.js";
var fingerprints = new WeakMap;
var embeddedFontFingerprint = (families) => {
  const cached = fingerprints.get(families);
  if (cached !== undefined)
    return cached;
  const entries = [...families].sort(([left], [right]) => {
    if (left < right)
      return -1;
    if (left > right)
      return 1;
    return 0;
  });
  const fingerprint = boundedContentIdentity(JSON.stringify(entries));
  fingerprints.set(families, fingerprint);
  return fingerprint;
};
export {
  embeddedFontFingerprint
};
