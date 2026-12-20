/** The one semantic compiler for canonical sidebar, controlled and public comments. */
import { type Err, type Ok, type TaggedErrorClass } from "better-result";
import { type CreateCommentOp, type DocumentOp, type IdLease } from "@stll/docx-core/ops";
import { type CanonicalRefusalGround } from "../types/canonicalCapabilities.js";
import type { Comment } from "../types/content.js";
import type { Document } from "../types/document.js";
declare const CanonicalCommentErrorBase: TaggedErrorClass<"CanonicalCommentError">;
/**
 * A comment command the document does not allow, such as a reply to a missing
 * thread, or one no id is left to mint for.
 */
export declare class CanonicalCommentError extends CanonicalCommentErrorBase<{
    message: string;
    ground: CanonicalRefusalGround;
}> {
}
export type CanonicalCommentCommand = {
    type: "create";
    comment: CreateCommentOp["comment"];
    anchor: CreateCommentOp["anchor"];
} | {
    type: "update";
    id: number;
    content: Comment["content"];
} | {
    type: "resolve";
    id: number;
    status: "open" | "resolved";
} | {
    type: "delete";
    id: number;
} | {
    type: "replace";
    comments: readonly Comment[];
};
type CompileCanonicalCommentsOptions = {
    document: Document;
    command: CanonicalCommentCommand;
    /** The ids the author may mint, when it holds a lease. */
    idLease?: IdLease | undefined;
};
export declare const compileCanonicalComments: ({ document, command, idLease, }: CompileCanonicalCommentsOptions) => Err<never, CanonicalCommentError> | Ok<{
    ops: DocumentOp[];
    document: Document;
    commentId: number | undefined;
}, never>;
export declare const canonicalCommentBody: (document: Document, text: string, lease?: IdLease) => Comment["content"];
export {};
