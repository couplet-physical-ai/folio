import type { XmlElement } from "../../xmlParser.js";
import type { AnalyzedDocument } from "./blocks.js";
type StylesDocument = Pick<AnalyzedDocument, "stylesPath" | "stylesXml">;
export type SourceTableStyles = {
    /** The style the output writes a source table with where the plan gives
     *  it none; null writes it with no style. The same for every call. */
    styleFor: (table: XmlElement) => string | null;
    /** The definitions of the styles of `styleIds` the output's styles part
     *  takes; a template style handed out needs none. */
    definitions: (prefix: string, styleIds: ReadonlySet<string>) => string[];
};
export declare const sourceTableStylesFor: (template: StylesDocument, source: StylesDocument) => SourceTableStyles;
export {};
