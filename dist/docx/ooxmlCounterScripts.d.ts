/**
 * Script-specific `ST_NumberFormat` values (ECMA-376 Part 1 §17.18.59):
 * Chinese, Japanese and Korean numerals, enclosed digits, kana and hangul
 * sequences, and Thai, Devanagari, Cyrillic and Vietnamese counters.
 *
 * Every formatter here takes a non-negative safe integer and returns
 * `undefined` when the format has no spelling for it, so the caller writes the
 * decimal value instead of inventing a numeral.
 */
import type { CounterFormat } from "../types/document.js";
/**
 * Values past this start again from 1 in the Thai digit and roman formats.
 */
export declare const DIGIT_SET_PERIOD = 32767;
/**
 * A letter is written at most this many times before its set (Latin, Thai,
 * Cyrillic) starts again.
 */
export declare const MAX_LETTER_REPEATS = 30;
/** Start again from 1 past `period`; 0 stays 0. */
export declare const wrapCounter: (value: number, period: number) => number;
/**
 * `value` (a non-negative safe integer) in a script-specific format, or
 * `undefined` when `format` is not one of them or has no spelling for `value`.
 */
export declare const formatScriptCounter: (value: number, format: CounterFormat) => string | undefined;
