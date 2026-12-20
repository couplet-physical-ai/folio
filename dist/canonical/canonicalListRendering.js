// src/canonical/canonicalListRendering.ts
import {
  normalizeListModelRendering
} from "../docx/listModelNormalization.js";
var normalizeCanonicalListRendering = (document, cache) => normalizeListModelRendering(document, cache === undefined ? {} : { cache });
export {
  normalizeCanonicalListRendering
};
