import type { FolioAIBlock } from "./types.js";
/** Resolve explicit snapshot provenance, falling back to the legacy id-shape convention. */
export declare const folioAIBlockIdStability: ({ id, idStability, }: FolioAIBlock) => "stable" | "positional";
/**
 * A block as the package holds it. `idStability` is the reading's fact, not
 * the package's: a save writes a minted id into a paragraph it rewrites, so the
 * same paragraph reads as stated once reopened.
 */
export declare const persistedBlock: (block: FolioAIBlock) => FolioAIBlock;
export declare const stripBlockIdentityAttrs: (attrs: Record<string, unknown>) => Record<string, unknown>;
