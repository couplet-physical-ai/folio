/**
 * `value` when it already fits, and a value derived from it when it does not.
 *
 * The replacement is derived from the id being replaced and from nothing else.
 * A package-aware search for a free id would read better here and would be
 * wrong: the parser has no package to search, and an id that means one
 * paragraph while reading and another while writing is worse than the
 * vanishing chance of two rewritten ids landing on one value, which is a
 * duplicate rather than a package a consumer refuses.
 */
export declare const paraIdInRange: (value: string) => string;
/**
 * Rewrite out-of-range paragraph ids across a whole package.
 *
 * Returns the parts unchanged when every id already fits, so a save of a
 * document that never carried one is byte-identical.
 */
export declare const normalizeParaIdRangeInXmlParts: (parts: ReadonlyMap<string, string>) => Map<string, string>;
