/**
 * Script segmentation for per-character font selection.
 *
 * Word resolves a run's font per character across three slots: East-Asian code
 * points use `w:eastAsia`, complex-script code points (Arabic, Hebrew, Indic,
 * South-East Asian) use `w:cs`, and everything else uses `w:ascii`/`w:hAnsi`.
 * folio mirrors this by splitting a run's text into maximal same-script
 * segments that the measurer and the painter both consume, so line wrapping
 * stays in sync with rendering.
 *
 * A three-value discriminator rather than the `isCjk` boolean this started as:
 * the question is "which font slot does this character take?", which already
 * has three answers and may grow again.
 *
 * Ranges are authored with `\u` escapes only — never pasted glyphs (a pasted
 * glyph once silently corrupted an RTL character class here).
 */
/** Which of Word's font slots a code point selects. */
export declare const SCRIPT_CLASS: {
    /** `w:eastAsia` — CJK ideographs, kana, Hangul. */
    readonly eastAsia: "eastAsia";
    /** `w:cs` — Arabic, Hebrew, Indic, South-East Asian. */
    readonly complex: "complex";
    /** `w:hAnsi` — non-ASCII western text when that slot has its own face. */
    readonly hAnsi: "hAnsi";
    /** `w:ascii` / `w:hAnsi` — everything else. */
    readonly western: "western";
};
export type ScriptClass = (typeof SCRIPT_CLASS)[keyof typeof SCRIPT_CLASS];
export type ScriptSegment = {
    text: string;
    script: ScriptClass;
};
export type ScriptSegmentationOptions = {
    eastAsiaHint?: boolean | undefined;
    hasHAnsiFont?: boolean | undefined;
};
export type HAnsiFontSlot = {
    fontFamily?: string;
    alternateFontFamily?: string;
    hAnsiFontFamily?: string;
    hAnsiAlternateFontFamily?: string;
};
export declare function hasDistinctHAnsiFont({ fontFamily, alternateFontFamily, hAnsiFontFamily, hAnsiAlternateFontFamily, }: HAnsiFontSlot): boolean;
/**
 * True when a code point belongs to an East-Asian script that Word renders with
 * the `w:eastAsia` font slot: CJK ideographs, kana, Hangul, CJK symbols and
 * punctuation, and fullwidth/halfwidth forms.
 */
export declare function isCjkCodePoint(cp: number): boolean;
/**
 * True when the text contains at least one East-Asian code point. Callers use
 * this to skip segmentation entirely on the common all-Latin path.
 */
export declare function hasCjk(text: string): boolean;
/**
 * True when a code point belongs to a script Word renders with the `w:cs`
 * (complex script) font slot: the bidirectional scripts plus the Indic and
 * South-East Asian scripts that need contextual shaping.
 *
 * Checked after CJK, which owns the ranges above U+2E80 that would otherwise
 * overlap the presentation forms below.
 */
export declare function isComplexScriptCodePoint(cp: number): boolean;
/**
 * True when `w:rFonts/@w:hint="eastAsia"` moves a code point from the
 * `w:hAnsi` slot to the `w:eastAsia` slot (ECMA-376 §17.3.2.26): the ranges
 * the font-slot table resolves to the East Asian font whenever the hint is
 * `eastAsia`. Basic Latin never moves, and neither do the accented letters of
 * Latin-1 Supplement and the Latin Extended blocks, whose move the table also
 * conditions on the run's East Asian language.
 */
export declare function isEastAsiaHintCodePoint(cp: number): boolean;
/** Characters assigned to `w:hAnsi` when no East Asian hint moves them. */
export declare function isHAnsiCodePoint(cp: number): boolean;
/**
 * Whether a run's `w:hint="eastAsia"` takes effect. A run under `w:cs` or
 * `w:rtl` formats every character with the complex-script slot, which the
 * hint does not override.
 */
export declare function eastAsiaHintApplies(run: {
    readonly eastAsiaHint?: boolean | undefined;
    readonly forceComplexScript?: boolean | undefined;
    readonly rtl?: boolean | undefined;
}): boolean;
/**
 * Which font slot a single code point selects. CJK wins where ranges meet.
 * `eastAsiaHint` is the run's effective `w:hint="eastAsia"`
 * (see {@link eastAsiaHintApplies}).
 */
export declare function scriptClassOf(cp: number, options?: ScriptSegmentationOptions): ScriptClass;
/**
 * Per code point slot selection that keeps a cluster in one slot: call the
 * returned function with a text's code points in order. A code point that
 * extends a cluster ({@link extendsCluster}) takes the slot of the code point
 * before it; any other takes {@link scriptClassOf}. A mark at the start of
 * the text has no base and keeps its own slot.
 */
export declare function createScriptClassifier(options?: ScriptSegmentationOptions): (cp: number) => ScriptClass;
/**
 * True when a code point belongs to a right-to-left script.
 *
 * A subset of the complex-script ranges: Thai, Lao, Khmer, Myanmar, Tibetan and
 * the Indic scripts shape but read left to right. Shaping needs the answer
 * because the direction decides the order glyphs come back in, and a run shaped
 * the wrong way round reads backwards.
 */
export declare function isRightToLeftCodePoint(cp: number): boolean;
/** True when the text contains at least one right-to-left code point. */
export declare function hasRightToLeft(text: string): boolean;
/** True when any of the text can be ordered right to left. */
export declare const ordersRightToLeft: (text: string) => boolean;
/** True when a code point belongs to the Arabic script blocks. */
export declare function isArabicCodePoint(cp: number): boolean;
/**
 * ISO-15924 script tag for a text run when it needs script-ordered glyph
 * fallback, or `undefined` for default Latin/neutral ordering.
 */
export declare function detectRunScript(text: string): "Arab" | undefined;
/**
 * True when the text contains at least one complex-script code point. Callers
 * use this to skip segmentation entirely on the common all-Latin path.
 */
export declare function hasComplexScript(text: string): boolean;
/**
 * True when some code point of the text selects the `w:eastAsia` slot: a CJK
 * code point, or under an effective `w:hint="eastAsia"` one the hint moves.
 */
export declare function hasEastAsiaSlotText(text: string, eastAsiaHint?: boolean): boolean;
/** True when text selects `w:hAnsi` and the run has an independent hAnsi face. */
export declare function hasHAnsiSlotText(text: string, options?: {
    eastAsiaHint?: boolean | undefined;
}): boolean;
/**
 * Split text into maximal runs of one script class (CJK vs. non-CJK). Iterates
 * by code point so astral ideographs (surrogate pairs) are never split between
 * fonts, and a combining mark stays in its base character's segment (see
 * {@link createScriptClassifier}). Empty input yields no segments;
 * single-class input yields one. `eastAsiaHint` is the run's effective
 * `w:hint="eastAsia"`.
 */
export declare function segmentByScript(text: string, options?: ScriptSegmentationOptions): ScriptSegment[];
