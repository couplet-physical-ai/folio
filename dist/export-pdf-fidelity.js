// src/export-pdf-fidelity.ts
import { UNSUPPORTED_CONSTRUCT } from "./display-list/unsupportedConstructs.js";
var SEVERITY = {
  unsupported: "degraded",
  layoutGaps: "degraded",
  unencodable: "degraded",
  measurementSubstitutions: "approximate",
  embeddingSubstitutions: "approximate"
};
var isDiagnosticKind = (key) => Object.hasOwn(SEVERITY, key);
var buildPdfExportFidelityReport = (diagnostics) => {
  const counts = {
    unsupported: diagnostics.unsupported.length,
    layoutGaps: diagnostics.layoutGaps.length,
    unencodable: diagnostics.unencodable.length,
    measurementSubstitutions: diagnostics.measurementSubstitutions.length,
    embeddingSubstitutions: diagnostics.embeddingSubstitutions.length
  };
  let status = "no-reported-loss";
  for (const key of Object.keys(SEVERITY)) {
    if (!isDiagnosticKind(key) || counts[key] === 0)
      continue;
    if (key === "unsupported" && diagnostics.unsupported.every(({ construct }) => construct === UNSUPPORTED_CONSTRUCT.hiddenRun))
      continue;
    status = SEVERITY[key];
    if (status === "degraded")
      break;
  }
  return { status, counts };
};
export {
  buildPdfExportFidelityReport
};
