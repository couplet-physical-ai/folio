import type { BlockContent } from "../types/document.js";
declare const protectionKinds: readonly ["note", "drawing", "field", "comment"];
type ProtectionKind = (typeof protectionKinds)[number];
export type Inventory = Record<ProtectionKind, Map<string, number>>;
/**
 * The protected content `after` holds as a pending deletion and `before` did
 * not: an edit the reviewer sees as deleted, which Accept All may remove.
 */
export declare const newlyDeletedProtectedContent: (before: Inventory, after: Inventory) => Inventory;
export declare const missingProtectedContent: (expected: Inventory, actual: Inventory, retiredCommentIds: readonly number[], deleted?: Inventory) => ProtectionKind | null;
export declare const sameOriginalBlocks: (before: readonly BlockContent[], after: readonly BlockContent[], addedCommentIds: ReadonlySet<number>) => boolean;
/**
 * The protected content the edited blocks hold as a new tracked deletion,
 * which Accept All removes as the reviewer sees it.
 */
export declare const newlyDeletedProtectedBlocks: (before: readonly BlockContent[], after: readonly BlockContent[]) => Inventory;
/** The kind of protected content missing from the accepted blocks. */
export declare const missingProtectedBlockKind: (before: readonly BlockContent[], after: readonly BlockContent[], retiredCommentIds?: readonly number[], deleted?: Inventory) => ProtectionKind | null;
export {};
