export type TrackedCommentBoundary = {
    readonly type: "start" | "end";
    readonly commentId: number;
    readonly owner: "revision" | "parent";
};
type TrackedCommentBoundaryOwnerOptions = {
    boundaries: readonly TrackedCommentBoundary[] | null | undefined;
    type: TrackedCommentBoundary["type"];
    commentId: number;
    fallback: TrackedCommentBoundary["owner"];
};
export declare const trackedCommentBoundaryOwner: ({ boundaries, type, commentId, fallback, }: TrackedCommentBoundaryOwnerOptions) => TrackedCommentBoundary["owner"];
export {};
