/**
 * `CT_NonVisualDrawingProps` (`wp:docPr`, `wps:cNvPr`, `pic:cNvPr`) carries the
 * three authored strings every drawing object has: its name, its alt text
 * (`descr`) and its title. They are authored content, not folio's to mint, so
 * one reader and one writer own them for every drawing kind.
 */
import type { NonVisualDrawingNames } from "../types/document.js";
import type { XmlElement } from "./xmlParser.js";
export type { NonVisualDrawingNames };
/**
 * Read `@name`, `@descr` and `@title` off a `CT_NonVisualDrawingProps` element.
 *
 * An attribute that is not there stays absent. `@name` is schema-required, so
 * an unnamed object still writes one, and `name=""` is the marker the writer
 * below mints for exactly that: reading it back as an authored name would make
 * `absent → save → parse` land on `""` instead of absent, and no reader can
 * tell the two apart. `@descr` and `@title` are optional and written only when
 * authored, so `""` in either is a string someone wrote.
 */
export declare const parseNonVisualDrawingNames: (element: XmlElement | null | undefined) => NonVisualDrawingNames;
/**
 * The `name`, `descr` and `title` attributes of a `CT_NonVisualDrawingProps`
 * element, leading space included.
 *
 * `@name` is schema-required, so an object carrying none writes the empty
 * string. folio does not name an object it did not author: a generated
 * "Shape 3" would overwrite the author's own name for every drawing whose
 * name did not survive the model, and read back as authored content.
 */
export declare const serializeNonVisualDrawingNames: (names: NonVisualDrawingNames) => string;
