import type { ParsedFieldInstruction } from "../docx/fieldParser.js";
import type { FlowBlock, Page } from "../layout-engine/types.js";
import type { StyleDefinitions } from "../types/document.js";
import type { DeepReadonly } from "../types/documentModel.js";
type StyleReferencePage = {
    page: number;
    first: string;
    last: string;
};
/** Matching paragraphs in physical page order, by case-insensitive style name. */
export type RunningStyleReferences = ReadonlyMap<string, readonly StyleReferencePage[]>;
export type RunningStyleContext = {
    page: number;
    references: RunningStyleReferences;
};
type CollectStyleReferencesInput = {
    pages: readonly Page[];
    blocks: readonly FlowBlock[];
    styles: DeepReadonly<StyleDefinitions> | undefined;
};
export declare function collectRunningStyleReferences({ pages, blocks, styles, }: CollectStyleReferencesInput): RunningStyleReferences;
/** Search this page, then preceding pages, then the first following match. */
export declare function resolveRunningStyleReference(field: ParsedFieldInstruction, { page, references }: RunningStyleContext): string | undefined;
/** Reserve the longest running heading when one story is measured for all pages. */
export declare function runningStyleReferenceMeasureText(field: ParsedFieldInstruction, references: RunningStyleReferences | undefined): string | undefined;
export {};
