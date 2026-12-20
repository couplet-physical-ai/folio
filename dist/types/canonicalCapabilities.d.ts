/** Remaining seams to retire before the canonical session becomes the only authority. */
export declare const CANONICAL_GAP: {
    readonly trackedTableStructure: "tracked-table-structure";
};
export type CanonicalGap = (typeof CANONICAL_GAP)[keyof typeof CANONICAL_GAP];
/**
 * Rules a document states for itself. A refusal under one is the correct
 * outcome and stays after the cutover; it is never a gap to retire.
 */
export declare const CANONICAL_RULE: {
    readonly contentControlLock: "contentControlLock";
    readonly linkSuggestionShape: "linkSuggestionShape";
    readonly revisionContentShape: "revisionContentShape";
    readonly tableSnapshotPresence: "tableSnapshotPresence";
};
export type CanonicalRule = (typeof CANONICAL_RULE)[keyof typeof CANONICAL_RULE];
/** The editor message, in the folio catalog, a host shows for a refusal under each rule. */
export declare const CANONICAL_RULE_MESSAGE_KEYS: {
    readonly contentControlLock: "editor.contentLocked";
    readonly linkSuggestionShape: "editor.linkSuggestionUnavailable";
    readonly revisionContentShape: "editor.suggestionUnavailable";
    readonly tableSnapshotPresence: "editor.changeNotApplied";
};
/**
 * Conditions of the session or of the request, not of the document: the
 * session holds the capability, but cannot make this change now or was not
 * asked for one it can make. A refusal under one is correct and is never a gap
 * to retire.
 */
export declare const CANONICAL_CONDITION: {
    readonly notReady: "notReady";
    readonly notEditable: "notEditable";
    readonly composing: "composing";
    readonly invalidRequest: "invalidRequest";
    readonly idSpace: "idSpace";
    readonly stale: "stale";
    readonly hostTransaction: "hostTransaction";
    readonly internal: "internal";
};
export type CanonicalCondition = (typeof CANONICAL_CONDITION)[keyof typeof CANONICAL_CONDITION];
/**
 * The editor message, in the folio catalog, a host shows for a refusal under
 * any gap: the change cannot be made here yet.
 */
export declare const CANONICAL_GAP_MESSAGE_KEY: "editor.changeUnavailable";
/**
 * The editor message, in the folio catalog, a host shows for a refusal under
 * any condition: the change was not made.
 */
export declare const CANONICAL_CONDITION_MESSAGE_KEY: "editor.changeNotApplied";
/** A catalog key a refusal notice reads. */
export type CanonicalRefusalMessageKey = (typeof CANONICAL_RULE_MESSAGE_KEYS)[CanonicalRule] | typeof CANONICAL_GAP_MESSAGE_KEY | typeof CANONICAL_CONDITION_MESSAGE_KEY;
/**
 * What a host shows for a refusal, always from the folio catalog, which the
 * host translates: the editor's own message for a rule the document states,
 * that the change was not made for a condition, and that the change cannot be
 * made here yet for a gap. The session's own message describes the refusal
 * for logs and `onError`, never for the user.
 */
export declare const canonicalRefusalNotice: (ground: CanonicalRefusalGround, translate: (key: CanonicalRefusalMessageKey) => string) => string;
/**
 * The ground for a refusal: a capability the session does not have yet, a
 * rule the document or its review records state, or a condition of the
 * session or the request. A host tells "not supported yet" from "not allowed"
 * from "not now" by which one is present.
 */
export type CanonicalRefusalGround = {
    gap: CanonicalGap;
    rule?: never;
    condition?: never;
} | {
    rule: CanonicalRule;
    gap?: never;
    condition?: never;
} | {
    condition: CanonicalCondition;
    gap?: never;
    rule?: never;
};
export declare const CANONICAL_CAPABILITIES: {
    readonly "tracked-table-structure": {
        readonly owner: "controller";
        readonly kind: "refusal";
        readonly adapters: readonly ["react", "vue"];
        readonly summary: "Suggested table changes refuse markup the tracked table records cannot express: a row insertion or deletion in a table holding captured markup, wrapper stacks or row content controls; a column or cell edit in a table whose rows keep captured markup between their cells; a table inserted or deleted with captured markup, bookmarks, wrapper stacks or property revisions; a column deletion through a cell spanning other columns.";
    };
};
/**
 * The engine a headless reviewer holds its document in: the canonical
 * session, as the editors do.
 */
export type HeadlessReviewerSession = "canonical";
export declare const canonicalRefusalMessage: (gap: CanonicalGap, message: string) => string;
