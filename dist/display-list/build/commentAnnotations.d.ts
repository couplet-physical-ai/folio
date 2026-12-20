import type { Comment } from "../../types/document.js";
export type DisplayCommentInput = {
    readonly id: number;
    readonly author: string;
    readonly contents: string;
};
export declare const displayCommentsFrom: (comments: readonly Comment[]) => readonly DisplayCommentInput[];
