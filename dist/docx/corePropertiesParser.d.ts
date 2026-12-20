import type { DocxPackage } from "../types/document.js";
type DocumentProperties = NonNullable<DocxPackage["properties"]>;
/** Parse recognized package metadata from `docProps/core.xml`. */
export declare const parseCoreProperties: (xml: string | null) => DocumentProperties | undefined;
/** Parse recognized extended properties from `docProps/app.xml`. */
export declare const parseExtendedProperties: (xml: string | null) => Pick<DocumentProperties, "company" | "manager" | "template"> | undefined;
/** Parse custom properties from `docProps/custom.xml` (ECMA-376 Part 1 §22.3). */
export declare const parseCustomProperties: (xml: string | null) => Record<string, string> | undefined;
export {};
