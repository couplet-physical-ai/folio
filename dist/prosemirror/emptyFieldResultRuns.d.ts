import type { Run, RunPropertyChange, TextFormatting } from "../types/document.js";
/** The single field mark lists every revision held by its invisible result runs. */
export declare const emptyFieldRunPropertyChanges: (runs: readonly Run[]) => RunPropertyChange[];
type ResolveEmptyFieldResultRunsOptions = {
    runs: readonly Run[];
    mode: "accept" | "reject";
    revisionIds: ReadonlySet<number> | null;
};
type ResolvedEmptyFieldResultRuns = {
    runs: Run[];
    visibleFormatting: TextFormatting | undefined;
    visibleFormattingChanged: boolean;
};
/** Resolve each authored run separately; a field mark carries their combined revisions. */
export declare const resolveEmptyFieldResultRuns: ({ runs, mode, revisionIds, }: ResolveEmptyFieldResultRunsOptions) => ResolvedEmptyFieldResultRuns | null;
export {};
