/** Convert browser list markup into the editor's numbered-paragraph model. */
import { Slice } from "prosemirror-model";
import type { EditorView } from "prosemirror-view";
/**
 * Flatten only list containers. Other HTML remains in place for the normal
 * clipboard parser, including tables and inline formatting inside list items.
 */
export declare const flattenPastedHtmlLists: (html: string) => string;
/** Resolve clipboard-only list hints against fresh document numbering ids. */
export declare const numberPastedHtmlLists: (slice: Slice, view: EditorView) => Slice;
