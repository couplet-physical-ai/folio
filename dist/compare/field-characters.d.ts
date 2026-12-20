/**
 * The field characters a field that spans paragraphs is read as. Such a
 * field cannot be one inline atom: its `begin`, instruction, `separate` and
 * `end` stand apart, each kept as the markup it was written as. A table of
 * contents is the common one: it opens in its first entry and closes in its
 * last, so an entry a revision adds or removes there moves the character.
 */
/**
 * The identity of a field character kept as `xml`, or `null` for any other
 * markup. Revision-session ids are no document fact of it.
 */
export declare const fieldCharacterKey: (xml: string) => string | null;
export declare const isUnrevisableAnnotationXml: (xml: string) => boolean;
