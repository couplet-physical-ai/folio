/** A template's inventory: what a plan may name when it places blocks onto it. */
import { Result } from "better-result";
import { type AnalyzedDocument } from "./blocks.js";
import { type StoryField } from "./story.js";
import { type DocxTemplateInspection, TemplatePlanError } from "./types.js";
import { type RawPart } from "./xml.js";
/** The fields of a part other than the main document, read as one story. */
export declare const partFields: (part: RawPart) => StoryField[];
/** The header and footer parts the main document names, in relationship order. */
export declare const headerFooterPaths: ({ pkg }: AnalyzedDocument) => string[];
/**
 * The header and footer parts of a package, read. A part the document names
 * that has no readable root is a refusal: skipping it would hide its fields.
 */
export declare const readHeaderFooterParts: (analyzed: AnalyzedDocument) => Promise<Result<RawPart[], TemplatePlanError>>;
/** Build the inspection of an analysed template. */
export declare const inspectAnalyzedTemplate: (analyzed: AnalyzedDocument) => Promise<Result<DocxTemplateInspection, TemplatePlanError>>;
/**
 * Read a template into what a plan may name: the block manifest plus its
 * styles, numbering definitions, fields, sections and bookmarks.
 */
export declare const inspectDocxTemplate: (docx: Uint8Array) => Promise<Result<DocxTemplateInspection, TemplatePlanError>>;
