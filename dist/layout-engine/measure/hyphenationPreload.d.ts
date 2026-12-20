/**
 * Awaitable dictionary loading for hosts that measure once and cannot re-run
 * layout when a dictionary arrives (headless layout, tests).
 */
import { Result } from "better-result";
import { type HyphenationDictionaryError } from "./hyphenationDictionaries.js";
/**
 * Load the dictionaries `locales` need before measuring, so a synchronous
 * layout pass hyphenates on its first run. Locales without a dictionary are
 * ignored.
 */
export declare const preloadHyphenationDictionaries: (locales: Iterable<string>) => Promise<Result<void, HyphenationDictionaryError>>;
