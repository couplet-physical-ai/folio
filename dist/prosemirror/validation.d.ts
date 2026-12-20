import type { Node as PMNode } from "prosemirror-model";
export type ProseMirrorDocumentValidationIssue = {
    path: string;
    message: string;
};
export type ValidateProseMirrorDocumentResult = {
    valid: boolean;
    issues: ProseMirrorDocumentValidationIssue[];
};
export declare class ProseMirrorDocumentValidationError extends Error {
    readonly issues: ProseMirrorDocumentValidationIssue[];
    constructor(context: string, issues: ProseMirrorDocumentValidationIssue[]);
}
export declare const validateProseMirrorDocument: (doc: PMNode) => ValidateProseMirrorDocumentResult;
/** The pairing pass over every node, skipping none: the reference for the skip. */
export declare const bookmarkIssuesWalkingEveryNode: (doc: PMNode) => ProseMirrorDocumentValidationIssue[];
/** The pairing pass as validation runs it. */
export declare const bookmarkIssues: (doc: PMNode) => ProseMirrorDocumentValidationIssue[];
export declare const assertValidProseMirrorDocument: (doc: PMNode, context: string) => void;
/** A story document that passed validation, as the next one is checked against it. */
export type ValidatedStory = {
    doc: PMNode;
    /** The indices of its children holding a bookmark boundary. */
    holders: readonly number[];
};
/**
 * {@link assertValidProseMirrorDocument} for a story document, checking only
 * the top-level children that `previous`, the last document that passed,
 * did not hold: the run of children from the start and the run to the end
 * that are the very nodes `previous` held were valid there, and the bookmark
 * pass visits the children holding a boundary, kept ones by their shifted
 * index. Gives what the next document is checked against.
 */
export declare const assertValidProseMirrorDocumentKeeping: (doc: PMNode, context: string, previous: ValidatedStory | undefined) => ValidatedStory;
export declare const formatProseMirrorDocumentIssues: (issues: ProseMirrorDocumentValidationIssue[]) => string[];
