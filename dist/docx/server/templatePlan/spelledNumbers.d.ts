/**
 * Counters a list writes out in words (`cardinalText`, `ordinalText`), as
 * the reference consumer writes them in English: the first letter
 * capitalised, tens and units joined by a hyphen, no "and" (`One hundred
 * one`, `Twenty-first`, `One thousand nine hundred ninety-ninth`).
 */
/** `cardinalText` in English, or null for a counter not written out here. */
export declare const englishCardinal: (value: number) => string | null;
/** `ordinalText` in English, or null for a counter not written out here. */
export declare const englishOrdinal: (value: number) => string | null;
