export type DocxXmlSafetyIssue = "doctype-forbidden" | "entity-forbidden" | "not-well-formed";
export declare const getDocxXmlLexicalIssue: (xml: string) => DocxXmlSafetyIssue | null;
export declare const getDocxXmlSafetyIssue: (xml: string) => DocxXmlSafetyIssue | null;
