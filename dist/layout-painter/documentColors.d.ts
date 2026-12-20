export declare const AUTHORED_BACKGROUND_COLOR_VAR = "--doc-authored-background-color";
export declare const AUTHORED_TEXT_COLOR_VAR = "--doc-run-color";
/** Paint a document text color and expose it to the dark-mode color transform. */
export declare const setAuthoredTextColor: (style: CSSStyleDeclaration, color: string) => void;
/**
 * Paint an OOXML background and retain its authored color for dark-mode adaptation.
 * The custom property is presentation-only; serialization still uses the model value.
 */
export declare const setAuthoredBackgroundColor: (style: CSSStyleDeclaration, color: string) => void;
export declare function getAutomaticTextColorForBackground(backgroundColor: string | undefined): string | undefined;
