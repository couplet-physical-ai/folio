/**
 * Supported VML named colors mapped to bare uppercase 6-digit RGB hex.
 *
 * Covers the 16 HTML 4 / VML `ST_ColorType` basic named colors plus the
 * `grey` spelling alias. Shared by VML preview rendering and VML watermark
 * parsing so both accept the same named-color vocabulary without drift.
 */
export declare const VML_NAMED_COLOR_HEX: {
    black: string;
    white: string;
    red: string;
    green: string;
    blue: string;
    yellow: string;
    gray: string;
    grey: string;
    silver: string;
    maroon: string;
    purple: string;
    fuchsia: string;
    lime: string;
    olive: string;
    navy: string;
    teal: string;
    aqua: string;
};
/**
 * Resolve a VML named color (case-insensitive, surrounding whitespace ignored)
 * to its bare uppercase 6-digit RGB hex value, or `undefined` if unsupported.
 */
export declare const resolveVmlNamedColor: (value: string) => string | undefined;
/**
 * Whether `value` is a supported VML named color (case-insensitive,
 * surrounding whitespace ignored).
 */
export declare const isSupportedVmlNamedColor: (value: string) => boolean;
