/**
 * EmptyParagraphFormat — re-establishes stored marks for an empty styled
 * paragraph so typed text inherits the style's run formatting (bold, color,
 * size, font).
 *
 * Why this exists:
 * An empty paragraph carries its run defaults in the `defaultTextFormatting`
 * attr (set at load by `toProseDoc`, and when a style is applied via
 * `applyStyle`). The visible painter only derives font/size from that attr,
 * so an empty heading renders a correctly sized caret — but typed text only
 * becomes bold/colored if it carries real marks. Those marks live in
 * `storedMarks`, which ProseMirror clears on the next selection change
 * (e.g. when the style picker dropdown returns focus to the editor).
 *
 * This plugin watches for the caret sitting in an empty paragraph with no
 * stored marks and re-derives them from `defaultTextFormatting`, but only
 * when the defaults carry formatting the painter can't reproduce on its own
 * (bold/italic/color/…). Plain body paragraphs (font + size only) are left
 * untouched so ordinary typed text stays mark-free and serializes cleanly.
 */
import { type EditorState, Plugin, type PluginKey } from "prosemirror-state";
import type { Extension } from "../types.js";
export declare const emptyParagraphFormatKey: Readonly<{
    key: string;
    createKey: () => PluginKey<unknown>;
    owns: (plugin: Plugin<unknown>) => boolean;
    get: (state: EditorState) => Plugin<unknown> | undefined;
    getState: (state: EditorState) => unknown;
}>;
export declare const EmptyParagraphFormatExtension: (options?: Partial<Record<string, unknown>> | undefined) => Extension;
