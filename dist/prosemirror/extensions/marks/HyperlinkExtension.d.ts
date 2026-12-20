/**
 * Hyperlink Mark Extension
 */
import type { EditorState } from "prosemirror-state";
import type { MarkExtension } from "../types.js";
export declare function isHyperlinkActive(state: EditorState): boolean;
export declare function getHyperlinkAttrs(state: EditorState): {
    href: string;
    tooltip?: string;
} | null;
export declare function getSelectedText(state: EditorState): string;
export declare const HyperlinkExtension: (options?: Partial<Record<string, unknown>> | undefined) => MarkExtension;
