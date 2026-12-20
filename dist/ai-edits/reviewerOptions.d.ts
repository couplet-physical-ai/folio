/**
 * The options objects {@link FolioDocxReviewer}'s edit and review entries
 * take, as {@link assertFolioOptions} holds them. Each field list is bound to
 * its type, so an option added to a type without a field here fails to
 * compile.
 */
import { type FolioOptionsSpec } from "../strict-options.js";
export declare const REVISION_STAMP_RULE: {
    readonly kind: "value";
    readonly expected: string;
    readonly accepts: (value: unknown) => boolean;
} | {
    readonly kind: "object";
    readonly fields: Readonly<Record<string, {
        readonly presence: "optional" | "required";
        readonly rule: {
            readonly kind: "value";
            readonly expected: string;
            readonly accepts: (value: unknown) => boolean;
        } | /*elided*/ any;
    }>>;
};
export declare const APPLY_MODE_RULE: {
    readonly kind: "value";
    readonly expected: string;
    readonly accepts: (value: unknown) => boolean;
} | {
    readonly kind: "object";
    readonly fields: Readonly<Record<string, {
        readonly presence: "optional" | "required";
        readonly rule: {
            readonly kind: "value";
            readonly expected: string;
            readonly accepts: (value: unknown) => boolean;
        } | /*elided*/ any;
    }>>;
};
export declare const APPLY_OPERATIONS_OPTIONS: FolioOptionsSpec;
export declare const APPLY_DOCUMENT_OPERATIONS_OPTIONS: FolioOptionsSpec;
export declare const APPLY_DOCUMENT_OPERATIONS_TO_STORY_OPTIONS: FolioOptionsSpec;
export declare const REVIEWER_OPTIONS: FolioOptionsSpec;
export declare const APPLY_AI_EDITS_TO_BUFFER_OPTIONS: FolioOptionsSpec;
export declare const REJECT_CHANGE_OPTIONS: FolioOptionsSpec;
export declare const REJECT_CHANGES_OPTIONS: FolioOptionsSpec;
export declare const REJECT_ALL_OPTIONS: FolioOptionsSpec;
export declare const ACCEPT_SUGGESTION_OPTIONS: FolioOptionsSpec;
export declare const RESOLVE_COMMENT_OPTIONS: FolioOptionsSpec;
export declare const REPLY_OPTIONS: FolioOptionsSpec;
export declare const REAUTHOR_OPTIONS: FolioOptionsSpec;
export declare const DELETE_COMMENTS_OPTIONS: FolioOptionsSpec;
export declare const RESOLVE_REVIEWED_STORY_OPTIONS: FolioOptionsSpec;
export declare const MATCH_STORY_TABLE_GEOMETRY_OPTIONS: FolioOptionsSpec;
export declare const SAVE_OPTIONS: FolioOptionsSpec;
