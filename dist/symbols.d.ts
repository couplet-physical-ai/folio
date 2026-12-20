/**
 * Symbol catalog for the "Insert Symbol" dialog.
 *
 * Framework-neutral data + filtering shared by every folio adapter (React,
 * Vue, ...), so the two never drift on which symbols they offer. Category
 * display names are i18n keys (`dialogs.insertSymbol.categories.*`) resolved by
 * each adapter's own translator; the `char`/`name` pairs are the raw catalog.
 */
export type SymbolEntry = {
    /** The character to insert. */
    char: string;
    /** English descriptive name, used for search matching. */
    name: string;
};
/** i18n message keys for the symbol-category display labels. */
export type SymbolCategoryNameKey = "dialogs.insertSymbol.categories.common" | "dialogs.insertSymbol.categories.arrows" | "dialogs.insertSymbol.categories.math" | "dialogs.insertSymbol.categories.greek" | "dialogs.insertSymbol.categories.currency" | "dialogs.insertSymbol.categories.shapes";
export type SymbolCategory = {
    /** Stable category id (also the default active tab). */
    name: string;
    /** i18n key for the category's display label. */
    nameKey: SymbolCategoryNameKey;
    symbols: SymbolEntry[];
};
/** A catalog entry tagged with the category it belongs to (search results). */
export type SymbolSearchEntry = SymbolEntry & {
    category: string;
};
export declare const SYMBOL_CATEGORIES: SymbolCategory[];
/** Every catalog symbol, flattened and tagged with its category. */
export declare const ALL_SYMBOLS: SymbolSearchEntry[];
/**
 * Symbols whose descriptive name contains `query` (case-insensitive), or whose
 * character is exactly `query`. An empty/whitespace query returns `[]` so
 * callers fall back to the active category.
 */
export declare function filterSymbols(query: string): SymbolSearchEntry[];
