import type { DisplayUnsupported } from "./display-list/types.js";
import type { HeadlessFontSubstitution } from "./fonts/headlessMeasure.js";
import type { HeadlessLayoutGap } from "./headless-layout.js";
import type { PdfSubstitution, PdfUnencodable } from "./pdf/writePdf.js";
export type PdfExportDiagnostics = {
    /** Constructs the display list or the PDF could not represent. */
    readonly unsupported: readonly DisplayUnsupported[];
    /** Stories the headless pipeline does not paginate. */
    readonly layoutGaps: readonly HeadlessLayoutGap[];
    /** Faces measured with a stand-in. */
    readonly measurementSubstitutions: readonly HeadlessFontSubstitution[];
    /** Faces embedded as a stand-in. */
    readonly embeddingSubstitutions: readonly PdfSubstitution[];
    /** Code points painted as `.notdef` because no supplied face covers them. */
    readonly unencodable: readonly PdfUnencodable[];
};
type DiagnosticKind = keyof PdfExportDiagnostics;
type Severity = "approximate" | "degraded";
/** Only reported issues are visible here. A clean report cannot establish visual equivalence. */
export type PdfExportFidelityReport = {
    readonly status: "no-reported-loss" | Severity;
    readonly counts: Readonly<Record<DiagnosticKind, number>>;
};
export declare const buildPdfExportFidelityReport: (diagnostics: Readonly<Record<Exclude<DiagnosticKind, "unsupported">, readonly unknown[]>> & {
    readonly unsupported: readonly Pick<DisplayUnsupported, "construct">[];
}) => PdfExportFidelityReport;
export {};
