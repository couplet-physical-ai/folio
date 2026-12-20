// src/layout-engine/measure/hyphenationPreload.ts
import { Result } from "better-result";
import {
  hyphenationDictionaryFor,
  requestHyphenationDictionary
} from "./hyphenationDictionaries.js";
var preloadHyphenationDictionaries = async (locales) => {
  const dictionaries = new Set;
  for (const locale of locales) {
    const dictionary = hyphenationDictionaryFor(locale);
    if (dictionary !== undefined) {
      dictionaries.add(dictionary);
    }
  }
  const settled = await Promise.all([...dictionaries].map(requestHyphenationDictionary));
  for (const outcome of settled) {
    if (outcome.status === "failed") {
      return Result.err(outcome.error);
    }
  }
  return Result.ok(undefined);
};
export {
  preloadHyphenationDictionaries
};
