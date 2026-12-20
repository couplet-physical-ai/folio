/**
 * Converts ProseMirror paragraph attributes to layout ParagraphAttrs:
 * alignment, spacing, indentation, borders, tab stops, and list markers.
 */
import { type FontAlternates } from "../../fonts/fontAlternates.js";
import type { ParagraphAttrs } from "../../layout-engine/types.js";
import { type ListCounterStreams, type VisibleListMarker } from "../../prosemirror/listMarker.js";
import type { ParagraphAttrs as PMParagraphAttrs } from "../../prosemirror/schema/nodes.js";
import type { TextFormatting, Theme } from "../../types/document.js";
import type { DeepReadonly } from "../../types/documentModel.js";
/** The marker the list counters give a paragraph where it sits in its story. */
export type ParagraphListMarker = VisibleListMarker["marker"];
/** What a paragraph's layout attributes read besides its own attributes and list marker. */
type ParagraphAttrsInputs = {
    theme: DeepReadonly<Theme> | null | undefined;
    fontAlternates: FontAlternates | undefined;
    defaultTabStopTwips: number | undefined;
    /** `w:doNotUseHTMLParagraphAutoSpacing`: automatic spacing is off. */
    doNotUseHTMLParagraphAutoSpacing: boolean;
    /**
     * Resolved paragraph-mark run properties, the base of the list marker's
     * typography. Lazy: only paragraphs that paint a marker resolve them.
     */
    paragraphMarkFormatting: () => DeepReadonly<TextFormatting> | undefined;
};
type ConvertParagraphAttrsOptions = ParagraphAttrsInputs & {
    listCounterStreams: ListCounterStreams;
};
/** A section mark consumes space after even when it paints no line. */
export declare function sectionMarkSpaceAfter(pmAttrs: PMParagraphAttrs, doNotUseHTMLParagraphAutoSpacing: boolean): number;
/** A paragraph's layout attributes, advancing the list counters past it. */
export declare function convertParagraphAttrs(pmAttrs: PMParagraphAttrs, { listCounterStreams, ...inputs }: ConvertParagraphAttrsOptions): ParagraphAttrs;
/**
 * A paragraph's layout attributes given the marker the list counters give it.
 * The marker is the only input that depends on the paragraphs before it.
 */
export declare function paragraphAttrsWithListMarker(pmAttrs: PMParagraphAttrs, listMarker: ParagraphListMarker, { theme, fontAlternates, defaultTabStopTwips, doNotUseHTMLParagraphAutoSpacing, paragraphMarkFormatting, }: ParagraphAttrsInputs): ParagraphAttrs;
export {};
