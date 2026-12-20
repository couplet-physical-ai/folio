/**
 * Paragraph-id allocation shared by load-time seeding and the live
 * allocator plugin (`ParaIdAllocatorExtension`).
 *
 * Split out of
 * https://github.com/eigenpal/docx-editor/blob/main/packages/core/src/prosemirror/extensions/features/ParaIdAllocatorExtension.ts
 * (Apache-2.0); see that module for the id lifecycle rules.
 */
import { type Node as PMNode } from "prosemirror-model";
import type { EditorState, Plugin, PluginKey } from "prosemirror-state";
export type ParagraphPropertySourceSeed = {
    contract: string | null;
    tokens: ReadonlySet<string>;
};
export declare const paraIdAllocatorKey: Readonly<{
    key: string;
    createKey: () => PluginKey<ParagraphPropertySourceSeed>;
    owns: (plugin: Plugin<ParagraphPropertySourceSeed>) => boolean;
    get: (state: EditorState) => Plugin<ParagraphPropertySourceSeed> | undefined;
    getState: (state: EditorState) => ParagraphPropertySourceSeed | undefined;
}>;
export declare const isUsableParaId: (value: unknown) => value is string;
export declare const visitAuthoredParagraphs: (doc: PMNode, visit: (node: PMNode, pos: number) => void) => void;
/**
 * Allocate initial paragraph IDs before constructing editor state.
 *
 * Rebuilding only changed branches avoids applying one ProseMirror transaction
 * step per missing paragraph. Live edits still use the transaction-based plugin
 * below so history, mappings, and duplicate ownership retain their semantics.
 */
export declare const ensureParaIdsInDoc: (doc: PMNode) => PMNode;
/** {@link ensureParaIdsInDoc} for a state that already exists. */
export declare const ensureParaIdsInState: (state: EditorState) => EditorState;
