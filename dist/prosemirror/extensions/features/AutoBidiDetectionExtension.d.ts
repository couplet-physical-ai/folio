import { Plugin } from "prosemirror-state";
import type { EditorState, PluginKey } from "prosemirror-state";
import type { Extension } from "../types.js";
export declare const autoBidiDetectionKey: Readonly<{
    key: string;
    createKey: () => PluginKey<unknown>;
    owns: (plugin: Plugin<unknown>) => boolean;
    get: (state: EditorState) => Plugin<unknown> | undefined;
    getState: (state: EditorState) => unknown;
}>;
/**
 * Imperatively apply auto-bidi detection to a freshly built state (initial
 * load: Markdown import, DOCX import, template). `appendTransaction` does not
 * fire for the initial document, so seeded content needs this pass.
 *
 * Like the paraId allocator this is `ignoreTrackedChanges`, so a normalized
 * paragraph the user never edits is not in `changedParaIds`. An imported DOCX
 * whose Arabic arrived without `w:bidi` gets `{ source: "auto" }` here purely
 * for rendering; because `directionToAuthoredBidi` treats `"auto"` the same
 * as undecided, neither a full-repack save nor the selective-save path (dark
 * `selectiveSave` flag) writes `w:bidi` for it when the paragraph is not
 * otherwise edited. A manual toggle, or a paragraph whose `w:bidi` the source
 * document already carried, is unaffected — it always round-trips.
 */
export declare const ensureBaseDirectionInState: (state: EditorState) => EditorState;
export declare const AutoBidiDetectionExtension: (options?: Partial<Record<never, never>> | undefined) => Extension;
