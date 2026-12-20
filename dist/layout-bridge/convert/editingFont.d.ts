/**
 * The font the editing surface draws a run's text with, resolved by the owners
 * the painter uses: the run's slots come from `extractRunFormatting` and each
 * slot's stack from `resolveFontFamily`, so text the browser draws natively,
 * such as an IME composition, has the metrics of the painted text.
 */
import type { Mark } from "prosemirror-model";
import { type DocumentFontFacts } from "../../fonts/documentFontFacts.js";
import { type FontAlternates } from "../../fonts/fontAlternates.js";
import type { Theme } from "../../types/document.js";
import { type DeepReadonly, type ReadonlyDocument } from "../../types/documentModel.js";
export type EditingFontContext = {
    theme?: DeepReadonly<Theme> | null | undefined;
    fontAlternates?: FontAlternates | undefined;
    embeddedFontFamilyMap?: ReadonlyMap<string, string> | undefined;
    documentFontFacts?: DocumentFontFacts | undefined;
};
/** The font context the painter resolves a document's runs with. */
export declare const editingFontContextOf: (document: ReadonlyDocument | null, embeddedFontFamilyMap: ReadonlyMap<string, string> | undefined) => EditingFontContext;
/**
 * One CSS `font-family` for a font mark's text: the Western slot's stack, then
 * the East Asian slot's, with the generic family last. The painter draws each
 * script with its own slot; the browser reaches the East Asian faces for the
 * characters the Western faces lack. `null` when the mark names no font.
 */
export declare const editingFontFamily: (mark: Mark, context: EditingFontContext) => string | null;
