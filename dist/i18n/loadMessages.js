// src/i18n/loadMessages.ts
import { Result, TaggedError } from "better-result";
import { readRuntimeJsonAsset } from "../utils/runtimeJsonAsset.js";
import { resolveFolioLocale } from "./locales.js";
import { messages as english } from "./messages/en.gen.js";
var FolioMessageCatalogErrorBase = TaggedError("FolioMessageCatalogError");

class FolioMessageCatalogError extends FolioMessageCatalogErrorBase {
}
var assetOptions = {};
var catalogs = new Map;
var packagedCatalogUrl = (locale) => {
  switch (locale) {
    case "ar":
      return new URL("../../assets/i18n/ar.json", import.meta.url);
    case "cs":
      return new URL("../../assets/i18n/cs.json", import.meta.url);
    case "de":
      return new URL("../../assets/i18n/de.json", import.meta.url);
    case "es":
      return new URL("../../assets/i18n/es.json", import.meta.url);
    case "et":
      return new URL("../../assets/i18n/et.json", import.meta.url);
    case "fr":
      return new URL("../../assets/i18n/fr.json", import.meta.url);
    case "he":
      return new URL("../../assets/i18n/he.json", import.meta.url);
    case "hi":
      return new URL("../../assets/i18n/hi.json", import.meta.url);
    case "hu":
      return new URL("../../assets/i18n/hu.json", import.meta.url);
    case "it":
      return new URL("../../assets/i18n/it.json", import.meta.url);
    case "lt":
      return new URL("../../assets/i18n/lt.json", import.meta.url);
    case "lv":
      return new URL("../../assets/i18n/lv.json", import.meta.url);
    case "pl":
      return new URL("../../assets/i18n/pl.json", import.meta.url);
    case "pt-BR":
      return new URL("../../assets/i18n/pt-BR.json", import.meta.url);
    case "sk":
      return new URL("../../assets/i18n/sk.json", import.meta.url);
    case "tr":
      return new URL("../../assets/i18n/tr.json", import.meta.url);
    case "zh-CN":
      return new URL("../../assets/i18n/zh-CN.json", import.meta.url);
    default: {
      const exhaustive = locale;
      return exhaustive;
    }
  }
};
var catalogUrl = (locale) => {
  const { baseUrl } = assetOptions;
  if (baseUrl === undefined)
    return packagedCatalogUrl(locale);
  const url = new URL(baseUrl);
  if (!url.pathname.endsWith("/"))
    url.pathname += "/";
  url.pathname += `${locale}.json`;
  return url;
};
var hasCatalogShape = (value, shape) => {
  if (typeof shape === "string")
    return typeof value === "string";
  if (typeof value !== "object" || value === null || Array.isArray(value) || typeof shape !== "object" || shape === null || Array.isArray(shape)) {
    return false;
  }
  const valueRecord = value;
  const shapeRecord = shape;
  const keys = Object.keys(shapeRecord);
  return Object.keys(valueRecord).length === keys.length && keys.every((key) => Object.hasOwn(valueRecord, key) && hasCatalogShape(valueRecord[key], shapeRecord[key]));
};
var loadCatalog = async (locale) => {
  const value = assetOptions.catalogs?.[locale] ?? await readRuntimeJsonAsset(catalogUrl(locale));
  if (!hasCatalogShape(value, english))
    throw new Error(`The ${locale} catalog does not match the English catalog.`);
  return value;
};
var getLoadedFolioMessages = (locale) => {
  const resolved = resolveFolioLocale(locale);
  if (resolved === "en")
    return english;
  const cached = catalogs.get(resolved);
  return cached instanceof Promise ? undefined : cached;
};
var loadFolioMessages = (locale) => {
  const resolved = resolveFolioLocale(locale);
  if (resolved === "en")
    return Promise.resolve(english);
  const cache = catalogs;
  const cached = cache.get(resolved);
  if (cached !== undefined)
    return Promise.resolve(cached);
  const pending = loadCatalog(resolved).then((messages) => {
    cache.set(resolved, messages);
    return messages;
  }, (cause) => {
    cache.delete(resolved);
    throw new FolioMessageCatalogError({
      message: `The ${resolved} message catalog could not be loaded.`,
      locale: resolved,
      cause
    });
  });
  cache.set(resolved, pending);
  return pending;
};
var preloadFolioMessages = (locales) => {
  const requested = new Set;
  for (const locale of locales) {
    const resolved = resolveFolioLocale(locale);
    if (resolved !== "en")
      requested.add(resolved);
  }
  return Promise.all([...requested].map(loadFolioMessages)).then(() => Result.ok(undefined), (error) => Result.err(error));
};
var configureFolioMessageAssets = (options) => {
  assetOptions = options;
  catalogs = new Map;
};
var resetFolioMessageAssets = () => {
  configureFolioMessageAssets({});
};
export {
  FolioMessageCatalogError,
  configureFolioMessageAssets,
  getLoadedFolioMessages,
  loadFolioMessages,
  preloadFolioMessages,
  resetFolioMessageAssets
};
