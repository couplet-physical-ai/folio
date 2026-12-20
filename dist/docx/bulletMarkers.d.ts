/**
 * Fonts whose single-byte codes name pictographs rather than Latin letters.
 * A `w:lvlText` character below U+0100 only means a symbol glyph when the
 * numbering level's `w:rFonts` selects one of these faces.
 */
type MarkerFontFamily = {
    ascii?: string | undefined;
    hAnsi?: string | undefined;
};
/** The face a bullet level's `w:rFonts` names for its (Latin-range) marker character. */
export declare const bulletMarkerFontName: (formatting: {
    fontFamily?: MarkerFontFamily | undefined;
} | null | undefined) => string | undefined;
/**
 * Map a bullet level's `w:lvlText` to the character painted for it.
 *
 * `fontName` is the level's own `w:rFonts` face. When it is an ordinary text
 * font, a Latin-range character is the letter itself (the common `o` bullet
 * in a monospace face); without a named face the character is read as a
 * symbol-font code.
 */
export declare const convertBulletToUnicode: (bulletChar: string, fontName?: string) => string;
/**
 * The text face a bullet level's mark is a character of, when it is one: the
 * mark then looks as it does only in that face (the customary `o` of a
 * monospace face). Undefined for a level that names no face, for a symbol
 * face, and for a code a text face has no character for, which is read as
 * the shape it stands in for.
 */
export declare const bulletTextFace: (bulletChar: string, fontName: string | undefined) => string | undefined;
export {};
