/**
 * First-strong base-direction detection (the Unicode `dir="auto"` rule).
 *
 * Scans text for the first *strong* directional signal — an explicit bidi
 * control (RLM / ALM => RTL, LRM => LTR) or the first letter (`\p{L}`) — and
 * reports the base paragraph direction it implies. Digits, combining marks,
 * punctuation and whitespace are weak/neutral and skipped. Text with no strong
 * character returns `null` (undecided; the caller decides the default).
 *
 * Shared by the layout painter (paragraph base direction) and the auto-bidi
 * detector (sets `w:bidi` on Arabic/Hebrew-led paragraphs that arrived without
 * an explicit direction flag).
 */
export declare const RTL_STRONG_LETTER: RegExp;
export type BaseDirection = "rtl" | "ltr";
/**
 * Resolve the first-strong base direction of `text`, or `null` when the text
 * carries no strong directional character.
 */
export declare function detectBaseDirection(text: string): BaseDirection | null;
