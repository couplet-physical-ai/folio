/**
 * Paragraph Extension — paragraph node with alignment, spacing, indent, style commands
 *
 * Moves:
 * - NodeSpec from nodes.ts (paragraph, ParagraphAttrs, paragraphAttrsToDOMStyle, getListClass helpers)
 * - Commands from paragraph.ts (alignment, spacing, indent, style)
 */
import type { Command, EditorState } from "prosemirror-state";
import type { NumberingMap } from "../../../docx/numberingParser.js";
import type { ParagraphAlignment, ParagraphFormatting, TabStop, TextFormatting } from "../../../types/document.js";
import { type DeepReadonly } from "../../../types/documentModel.js";
import type { NodeExtension } from "../types.js";
export type ResolvedStyleAttrs = {
    paragraphFormatting?: DeepReadonly<ParagraphFormatting>;
    runFormatting?: DeepReadonly<TextFormatting>;
    /** Canonical OOXML style name, used when the document-local style id is localized. */
    styleName?: string;
    /**
     * Numbering definitions from the document package. When the applied style
     * carries a `w:numPr`, these resolve the numbering level into the list
     * marker attrs (template, per-level formats, counter key) so the painter
     * renders the style's numbering — e.g. "[Claim 1]" — instead of falling
     * back to a plain decimal marker.
     */
    numbering?: NumberingMap | null;
};
export declare function getParagraphAlignment(state: EditorState): ParagraphAlignment | null;
/** The selected paragraph's tab stops: its attrs, which the cascade shares. */
export declare function getParagraphTabs(state: EditorState): readonly DeepReadonly<TabStop>[] | null;
export declare function getStyleId(state: EditorState): string | null;
export declare function getParagraphBidi(state: EditorState): boolean;
/**
 * What a generated table of contents needs from its caller.
 *
 * The title is the caller's because this layer has no locale: a command in
 * `@stll/folio-core` cannot know whether the document should read "Table of
 * Contents", "Obsah" or "Inhaltsverzeichnis", and a hardcoded English string
 * is wrong in every document that is not in English. The host passes the
 * string it already renders its own UI with.
 */
export type GenerateTableOfContentsOptions = {
    /** Heading text for the table, in the document's language. */
    title: string;
};
/** Set the selected paragraphs' writing direction. */
export declare const setParagraphDirection: (direction: "ltr" | "rtl") => Command;
export declare const ParagraphExtension: (options?: Partial<Record<string, unknown>> | undefined) => NodeExtension;
