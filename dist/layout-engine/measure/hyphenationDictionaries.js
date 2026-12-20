// src/layout-engine/measure/hyphenationDictionaries.ts
import { TaggedError } from "better-result";
import { readRuntimeJsonAsset } from "../../utils/runtimeJsonAsset.js";
import { recordHyphenationDictionaryError } from "../layoutInstrumentation.js";
var HYPHENATION_DICTIONARY_IDS = [
  "cs",
  "en-gb",
  "en-us",
  "sk"
];
var assetOptions = {};
var packagedDictionaryUrl = (dictionary) => {
  switch (dictionary) {
    case "cs":
      return new URL("../../../assets/hyphenation/cs.json", import.meta.url);
    case "en-gb":
      return new URL("../../../assets/hyphenation/en-gb.json", import.meta.url);
    case "en-us":
      return new URL("../../../assets/hyphenation/en-us.json", import.meta.url);
    case "sk":
      return new URL("../../../assets/hyphenation/sk.json", import.meta.url);
    default:
      return dictionary;
  }
};
var dictionaryUrl = (dictionary) => {
  const { baseUrl } = assetOptions;
  if (baseUrl === undefined) {
    return packagedDictionaryUrl(dictionary);
  }
  const url = new URL(baseUrl);
  if (!url.pathname.endsWith("/")) {
    url.pathname += "/";
  }
  url.pathname += `${dictionary}.json`;
  return url;
};
var hyphenatorFor = async (patterns) => {
  const { default: createHyphenator } = await import("#hyphen");
  const hyphenate = createHyphenator(patterns);
  hyphenate("hyphenation");
  return hyphenate;
};
var loadDictionary = async (dictionary) => hyphenatorFor(assetOptions.dictionaries?.[dictionary] ?? await readRuntimeJsonAsset(dictionaryUrl(dictionary)));
var HYPHENATION_DICTIONARY_LOADERS = {
  cs: () => loadDictionary("cs"),
  "en-gb": () => loadDictionary("en-gb"),
  "en-us": () => loadDictionary("en-us"),
  sk: () => loadDictionary("sk")
};
var dictionaryLoaders = HYPHENATION_DICTIONARY_LOADERS;
var HyphenationDictionaryErrorBase = TaggedError("HyphenationDictionaryError");

class HyphenationDictionaryError extends HyphenationDictionaryErrorBase {
}
var createInitialStates = () => ({
  cs: { status: "unloaded" },
  "en-gb": { status: "unloaded" },
  "en-us": { status: "unloaded" },
  sk: { status: "unloaded" }
});
var dictionaryStates = createInitialStates();
var dictionaryGeneration = 0;
var activeRequests;
var dictionaryMisses = 0;
var getHyphenationDictionaryMisses = () => dictionaryMisses;
var lastLocale;
var lastDictionary;
var resolveDictionary = (locale) => {
  const normalized = locale.trim().replaceAll("_", "-").toLowerCase();
  const script = /^[a-z]{2,3}-([a-z]{4})(?:-|$)/u.exec(normalized)?.at(1);
  if (script && script !== "latn")
    return;
  const tag = script ? normalized.replace("-latn", "") : normalized;
  for (const id of HYPHENATION_DICTIONARY_IDS) {
    if (tag === id || tag[id.length] === "-" && tag.startsWith(id))
      return id;
  }
  return;
};
var hyphenationDictionaryFor = (locale) => {
  if (!locale)
    return;
  if (locale !== lastLocale) {
    lastDictionary = resolveDictionary(locale);
    lastLocale = locale;
  }
  return lastDictionary;
};
var getHyphenationDictionaryGeneration = () => dictionaryGeneration;
var importDictionary = (dictionary) => dictionaryLoaders[dictionary]().then((hyphenate) => ({
  status: "loaded",
  hyphenate
}), (cause) => ({
  status: "failed",
  error: new HyphenationDictionaryError({
    message: `The ${dictionary} hyphenation dictionary could not be loaded.`,
    dictionary,
    cause
  })
}));
var startLoad = (dictionary) => {
  const states = dictionaryStates;
  const promise = importDictionary(dictionary).then((settled) => {
    if (states !== dictionaryStates) {
      return settled;
    }
    states[dictionary] = settled;
    switch (settled.status) {
      case "failed":
        recordHyphenationDictionaryError(dictionary, settled.error);
        return settled;
      case "loaded":
        dictionaryGeneration += 1;
        return settled;
      default:
        return settled;
    }
  });
  states[dictionary] = { status: "loading", promise };
  return promise;
};
var requestHyphenationDictionary = (dictionary) => {
  const state = dictionaryStates[dictionary];
  switch (state.status) {
    case "unloaded":
      return startLoad(dictionary);
    case "loading":
      return state.promise;
    case "loaded":
    case "failed":
      return Promise.resolve(state);
    default:
      return state;
  }
};
var hyphenatorOrRequest = (dictionary) => {
  const state = dictionaryStates[dictionary];
  if (state.status === "loaded") {
    return state.hyphenate;
  }
  dictionaryMisses += 1;
  activeRequests?.add(dictionary);
  if (state.status === "unloaded") {
    startLoad(dictionary);
  }
  return;
};
var collectRequestedHyphenationDictionaries = (run) => {
  const outer = activeRequests;
  const missing = new Set;
  activeRequests = missing;
  try {
    return { result: run(), missing };
  } finally {
    activeRequests = outer;
  }
};
var configureHyphenationAssets = (options) => {
  assetOptions = options;
  const next = createInitialStates();
  for (const dictionary of HYPHENATION_DICTIONARY_IDS) {
    const state = dictionaryStates[dictionary];
    if (state.status === "loaded") {
      next[dictionary] = state;
    }
  }
  dictionaryStates = next;
};
var resetHyphenationDictionaries = (loaders = HYPHENATION_DICTIONARY_LOADERS) => {
  dictionaryLoaders = loaders;
  assetOptions = {};
  dictionaryStates = createInitialStates();
  dictionaryGeneration += 1;
};
var hyphenationDictionaryStatus = (dictionary) => dictionaryStates[dictionary].status;
export {
  HYPHENATION_DICTIONARY_IDS,
  HyphenationDictionaryError,
  collectRequestedHyphenationDictionaries,
  configureHyphenationAssets,
  getHyphenationDictionaryGeneration,
  getHyphenationDictionaryMisses,
  hyphenationDictionaryFor,
  hyphenationDictionaryStatus,
  hyphenatorOrRequest,
  requestHyphenationDictionary,
  resetHyphenationDictionaries
};
