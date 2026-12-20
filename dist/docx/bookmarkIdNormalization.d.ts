/**
 * Give repeated bookmark ranges independent identities before editor pairing.
 * The first range keeps its id. Ends close starts in encounter order, including
 * overlapping ambiguous ranges. Only colliding ids are repaired: those require
 * unique XML ids for a valid save. Every other source byte stays verbatim.
 */
export declare const normalizeBookmarkIdsInXmlParts: (parts: ReadonlyMap<string, string>) => ReadonlyMap<string, string>;
