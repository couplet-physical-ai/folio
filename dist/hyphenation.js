// src/hyphenation.ts
import {
  configureHyphenationAssets,
  HYPHENATION_DICTIONARY_IDS,
  HyphenationDictionaryError,
  hyphenationDictionaryFor
} from "./layout-engine/measure/hyphenationDictionaries.js";
import { preloadHyphenationDictionaries } from "./layout-engine/measure/hyphenationPreload.js";
export {
  HYPHENATION_DICTIONARY_IDS,
  HyphenationDictionaryError,
  configureHyphenationAssets,
  hyphenationDictionaryFor,
  preloadHyphenationDictionaries
};
