import type { FontInfo, FontTable } from "@stll/docx-core/model";
type DocumentFontInfo = Readonly<Pick<FontInfo, "family" | "pitch"> & {
    latinStyle?: "normal-sans" | "obtuse-square-cove";
    charset?: Readonly<NonNullable<FontInfo["charset"]>>;
}>;
export type DocumentFontFacts = OwnedDocumentFontFacts;
declare class OwnedDocumentFontFacts {
    #private;
    readonly cacheIdentity: string;
    constructor(fontsByName: Map<string, DocumentFontInfo>);
    fontInfoOf(name: string): DocumentFontInfo | undefined;
}
export declare const buildDocumentFontFacts: (fontTable: FontTable | null | undefined) => DocumentFontFacts | undefined;
export declare const documentFontFactsCacheIdentity: (facts: DocumentFontFacts | undefined) => string | undefined;
export declare const documentFontInfoOf: (fontName: string, facts: DocumentFontFacts | undefined) => DocumentFontInfo | undefined;
export {};
