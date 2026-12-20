import type { Node as PMNode } from "prosemirror-model";
import type { EditorState } from "prosemirror-state";
import type { FolioAIEditAppliedOperation, FolioAIEditOperation } from "./types.js";
type TextSpan = {
    from: number;
    to: number;
};
type RetiredCommentReceiptsOptions = {
    before: EditorState;
    after: PMNode;
    applied: readonly FolioAIEditAppliedOperation[];
    operations: readonly Pick<FolioAIEditOperation, "id" | "type">[];
    /** Canonical inline changes can relocate markers before later steps run. */
    sourceRanges?: ReadonlyMap<string, readonly TextSpan[]>;
    /** Anchors in the accepted story on either side of the batch. */
    acceptedCommentIds: (side: "before" | "after") => ReadonlySet<number> | null;
};
/** Report full anchor removal only where one operation owns the deletion. */
export declare const addRetiredCommentReceipts: ({ before, after, applied, operations, sourceRanges, acceptedCommentIds, }: RetiredCommentReceiptsOptions) => void;
export {};
