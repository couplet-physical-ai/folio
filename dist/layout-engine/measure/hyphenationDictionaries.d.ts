/**
 * On-demand hyphenation dictionaries for automatic hyphenation.
 *
 * Each pattern set is tens of kilobytes, and most documents never enable
 * `w:autoHyphenation`. The sets therefore ship as JSON data beside the package
 * (`assets/hyphenation/<id>.json`, exported as
 * `@stll/folio-core/hyphenation/<id>.json`) rather than as modules, so no
 * bundle carries them, and a dictionary is fetched only once measurement asks
 * to hyphenate a word in its language. A host that cannot fetch them from
 * there (a single-file bundle, offline, a strict `connect-src`) points
 * {@link configureHyphenationAssets} at another location or hands the data
 * over. Measurement is synchronous, so the first request starts the load and
 * hyphenates nothing. A layout run wrapped
 * in {@link collectRequestedHyphenationDictionaries} learns which dictionaries
 * it lacked, so its own editor can re-run layout on load or report the failure
 * (`controller/hyphenationReadiness`). Hosts that must lay out correctly on the
 * first pass (headless layout, tests) await `preloadHyphenationDictionaries`
 * (`./hyphenationPreload`) before measuring.
 *
 * This module sits on every editor's import graph, so it speaks in its own
 * settled-state union rather than `Result`, keeping the `Result` API out of
 * adapters' type checks; the preload boundary converts.
 */
import { type TaggedErrorClass } from "better-result";
export type HyphenateWord = (text: string) => string;
export type HyphenationDictionaryId = "cs" | "en-gb" | "en-us" | "sk";
/** The languages folio hyphenates, by dictionary. */
export declare const HYPHENATION_DICTIONARY_IDS: readonly HyphenationDictionaryId[];
export type HyphenationDictionaryLoaders = Readonly<Record<HyphenationDictionaryId, () => Promise<HyphenateWord>>>;
/**
 * One dictionary's patterns: the parsed contents of
 * `@stll/folio-core/hyphenation/<id>.json`, passed on unchanged.
 */
export type HyphenationPatterns = unknown;
export type HyphenationAssetOptions = {
    /**
     * The absolute URL of a directory holding the package's
     * `hyphenation/<id>.json` files, to fetch from instead of beside the package
     * (a CDN path of the same version, say).
     */
    readonly baseUrl?: string | URL;
    /**
     * Dictionaries the host already holds, used without fetching anything:
     * offline hosts, or pages whose Content Security Policy blocks the fetch.
     */
    readonly dictionaries?: Readonly<Partial<Record<HyphenationDictionaryId, HyphenationPatterns>>>;
};
declare const HyphenationDictionaryErrorBase: TaggedErrorClass<"HyphenationDictionaryError">;
export declare class HyphenationDictionaryError extends HyphenationDictionaryErrorBase<{
    message: string;
    dictionary: HyphenationDictionaryId;
    cause: unknown;
}> {
}
export type SettledHyphenationDictionary = Readonly<{
    status: "loaded";
    hyphenate: HyphenateWord;
}> | Readonly<{
    status: "failed";
    error: HyphenationDictionaryError;
}>;
type HyphenationDictionaryState = Readonly<{
    status: "unloaded";
}> | Readonly<{
    status: "loading";
    promise: Promise<SettledHyphenationDictionary>;
}> | SettledHyphenationDictionary;
/** Compare before and after a measurement to tell whether it lacked a dictionary. */
export declare const getHyphenationDictionaryMisses: () => number;
/** The dictionary that hyphenates text in `locale`, if one is bundled. */
export declare const hyphenationDictionaryFor: (locale: string | undefined) => HyphenationDictionaryId | undefined;
/** Changes whenever a dictionary finishes loading, so measurement caches cannot go stale. */
export declare const getHyphenationDictionaryGeneration: () => number;
/** Load `dictionary` once; later calls share the load or its settled outcome. */
export declare const requestHyphenationDictionary: (dictionary: HyphenationDictionaryId) => Promise<SettledHyphenationDictionary>;
/**
 * The loaded hyphenator for `dictionary`, or `undefined` while it is not
 * available. An unloaded dictionary starts loading, and a missing one is
 * recorded against the enclosing {@link collectRequestedHyphenationDictionaries}
 * run; the caller hyphenates nothing now.
 */
export declare const hyphenatorOrRequest: (dictionary: HyphenationDictionaryId) => HyphenateWord | undefined;
export type CollectedHyphenationDictionaries<T> = {
    result: T;
    /** Dictionaries the run needed and did not have: loading or failed. */
    missing: ReadonlySet<HyphenationDictionaryId>;
};
/** Run a synchronous layout pass and report the dictionaries it lacked. */
export declare const collectRequestedHyphenationDictionaries: <T>(run: () => T) => CollectedHyphenationDictionaries<T>;
/**
 * Set where hyphenation dictionaries come from; each call replaces the
 * previous options. Call it before opening documents. Loaded dictionaries are kept.
 * Requests for pending or failed dictionaries start fresh with the new options.
 */
export declare const configureHyphenationAssets: (options: HyphenationAssetOptions) => void;
/**
 * Test seam: forget every dictionary and the asset options so a test observes
 * the unloaded path, and optionally load through `loaders` (for example, ones
 * that fail) until the next reset.
 */
export declare const resetHyphenationDictionaries: (loaders?: HyphenationDictionaryLoaders) => void;
/** Test seam: which dictionaries have been requested or loaded. */
export declare const hyphenationDictionaryStatus: (dictionary: HyphenationDictionaryId) => HyphenationDictionaryState["status"];
export {};
