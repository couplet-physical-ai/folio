// src/i18n/locales.ts
import { FOLIO_LOCALES } from "./messages/locales.js";
var FOLIO_LOCALE_SET = new Set(FOLIO_LOCALES);
var isFolioLocale = (locale) => FOLIO_LOCALE_SET.has(locale);
var resolveFolioLocale = (locale) => {
  if (isFolioLocale(locale))
    return locale;
  try {
    const { baseName, language, script, region } = new Intl.Locale(locale);
    if (isFolioLocale(baseName))
      return baseName;
    if (script && region) {
      const regional = `${language}-${region}`;
      if (isFolioLocale(regional) && new Intl.Locale(regional).maximize().script === script)
        return regional;
    }
    return isFolioLocale(language) ? language : "en";
  } catch {
    return "en";
  }
};
export {
  isFolioLocale,
  resolveFolioLocale
};
