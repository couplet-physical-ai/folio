type ComplexScriptFormattingSource = {
    complexScriptFontFamily?: string;
    complexScriptAlternateFontFamily?: string;
    complexScriptFontSize?: number;
    complexScriptBold?: boolean;
    complexScriptItalic?: boolean;
};
export type ResolvedComplexScriptFormatting = {
    fontFamily?: string;
    alternateFontFamily?: string;
    fontSize?: number;
    bold?: boolean;
    italic?: boolean;
};
/** Resolve Word's independent complex-script slot into ordinary paint fields. */
export declare const resolveComplexScriptFormatting: (source: ComplexScriptFormattingSource) => ResolvedComplexScriptFormatting;
export declare const applyComplexScriptFormatting: <T extends {
    alternateFontFamily?: string;
}>(base: T, source: ComplexScriptFormattingSource) => T & ResolvedComplexScriptFormatting;
export declare const hasComplexScriptFormatting: (source: ComplexScriptFormattingSource) => boolean;
export {};
