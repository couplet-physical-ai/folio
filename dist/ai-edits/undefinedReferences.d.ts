/**
 * The one check both editing engines run before an explicit editing request
 * applies: every paragraph style and numbering instance an operation names
 * must exist in the document. A request naming one that does not is refused
 * with `missingStyle` or `missingNumbering`, whichever engine holds the
 * document; source-preserving imports (`undefinedReferences: "keep"`) keep
 * their references verbatim.
 */
import type { ReadonlyStyle, StyleResolver } from "../prosemirror/styles/styleResolver.js";
import type { StyleDefinitions } from "../types/document.js";
import type { FolioAIStagedEditOperation } from "./newListNumbering.js";
import type { FolioAIEditOperation } from "./types.js";
/**
 * What an editing request does with a style or numbering reference the
 * document does not define: `refuse` the operation, or `keep` the reference
 * verbatim (source-preserving imports).
 *
 * Editing callers explicitly select `refuse`: an undefined reference would
 * report a formatting edit without changing its appearance. Missing references are skipped with
 * `missingStyle` or `missingNumbering`.
 * Comparison and redline use `keep` for unknown source styles; their import
 * boundary clears destination style collisions with warnings before application.
 * The parser already normalizes undefined source numbering to none.
 */
export type FolioUndefinedReferencePolicy = "refuse" | "keep";
/** An operation as either engine holds it: staged (new lists deferred) or as parsed. */
type StagedOperation = FolioAIStagedEditOperation | FolioAIEditOperation;
/**
 * The styles a document defines, as the reference check reads them; `null`
 * when the caller cannot say (a state without the styles plugin), which checks
 * nothing.
 */
export type StyleDefinitionLookup = {
    get: (styleId: string) => ReadonlyStyle | undefined;
    paragraphStyles: () => ReadonlyStyle[];
} | null;
/** The lookup over a style resolver, for callers that hold a document model. */
export declare const styleDefinitionLookup: (resolver: StyleResolver) => NonNullable<StyleDefinitionLookup>;
/** Add only absent, explicitly requested built-in heading definitions. */
export declare const withOperationHeadingStyles: (definitions: StyleDefinitions | undefined, operations: readonly StagedOperation[]) => StyleDefinitions | undefined;
/** Share immutable style membership and added definitions within one batch. */
export declare const createOperationHeadingStyles: () => (definitions: StyleDefinitions | undefined, operation: StagedOperation) => StyleDefinitions | undefined;
/** Why an operation names a reference the document does not define. */
export type UndefinedReferenceRefusal = {
    reason: "missingStyle" | "missingNumbering";
    message: string;
};
type FindUndefinedOperationReferenceOptions = {
    operation: StagedOperation;
    styles: StyleDefinitionLookup;
    numberingInstanceIds: ReadonlySet<number> | null;
    undefinedReferences: FolioUndefinedReferencePolicy;
};
/** The first style or numbering reference the operation names that the document does not define. */
export declare const findUndefinedOperationReference: ({ operation, styles, numberingInstanceIds, undefinedReferences, }: FindUndefinedOperationReferenceOptions) => UndefinedReferenceRefusal | undefined;
export {};
