import { type TaggedErrorClass } from "better-result";
import type { Document } from "@stll/docx-core";
import type { CanonicalSaveSnapshot } from "../types/canonicalSave.js";
import { type FolioDocxSerializationPath, type FolioGetDocxOptions } from "../types/docxSerialization.js";
import type { SaveDiagnostic } from "./saveDiagnostics.js";
import type { FolioSelectiveSaveFlags } from "./selectiveSaveFlags.js";
import type { TripwireResult } from "./selectiveSaveTripwire.js";
declare const CanonicalSaveDiagnosticErrorBase: TaggedErrorClass<"CanonicalSaveDiagnosticError">;
/**
 * Forward a fidelity fallback through the adapters' existing error channel:
 * the save succeeded, by a path that rewrote more of the package.
 */
export declare class CanonicalSaveDiagnosticError extends CanonicalSaveDiagnosticErrorBase<{
    message: string;
    diagnostic: SaveDiagnostic;
}> {
}
/** The adapters' error channel for one fidelity fallback. */
export declare const canonicalSaveDiagnosticError: (diagnostic: SaveDiagnostic) => CanonicalSaveDiagnosticError;
declare const CanonicalSaveRepackRefusedErrorBase: TaggedErrorClass<"CanonicalSaveRepackRefusedError">;
/** A save allowed only to patch the loaded package found that it needs a repack. */
export declare class CanonicalSaveRepackRefusedError extends CanonicalSaveRepackRefusedErrorBase<{
    message: string;
}> {
}
type SerializeCanonicalSaveOptions = {
    snapshot: CanonicalSaveSnapshot;
    /** `"refuse"`: throw {@link CanonicalSaveRepackRefusedError} rather than build a repack. */
    repack?: "allow" | "refuse" | undefined;
    options?: FolioGetDocxOptions | undefined;
    featureFlags?: FolioSelectiveSaveFlags | undefined;
};
export declare const serializeCanonicalSave: ({ snapshot, repack: repackPolicy, options, featureFlags, }: SerializeCanonicalSaveOptions) => Promise<{
    buffer: ArrayBuffer;
    /** Whether the buffer is the selective patch of the baseline or a repack. */
    path: FolioDocxSerializationPath;
    document: Document;
    version: number;
    diagnostics: SaveDiagnostic[];
    tripwireResult: TripwireResult | null;
}>;
export {};
