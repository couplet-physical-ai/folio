/**
 * Shared XML utility functions for serializers.
 */
/**
 * Format a numeric value as an integer XML attribute.
 *
 * OOXML measure types (twips, EMU, half-points, eighths-of-point) are
 * integer-typed in the schema (xs:unsignedInt / xs:long / xs:int). Word
 * rejects floating-point values (e.g. `0.7 * 1440 === 1008.0000000000001`
 * from `inches * TWIPS_PER_INCH`), even though tolerant readers accept them.
 * Coerce to a finite integer at every serialization site.
 *
 * `NaN`/`Infinity`/`null`/`undefined` collapse to `'0'` rather than leaking
 * literal `"NaN"` or `"Infinity"` into the XML.
 */
export declare function intAttr(value: number | undefined | null): string;
/**
 * Verify that `xml` parses to exactly one root element named `expectedLocalName`
 * (namespace prefix ignored). Used to gate raw XML snapshots — e.g. an SDT's
 * `rawEndPropertiesXml` — before splicing it verbatim
 * into a serialized document. Those snapshots are normally produced by our
 * own parser, but they can also arrive from an untrusted surface (a
 * programmatically constructed node, a collaboration payload); a value that
 * is not a single well-formed `<w:sdtPr>`/`<w:sdtEndPr>` element could inject
 * sibling markup or close the enclosing `<w:sdt>` early. Callers should fall
 * back to a synthesized properties block when this returns `false`.
 */
export declare function isSingleWellFormedElement(xml: string, expectedLocalName: string): boolean;
