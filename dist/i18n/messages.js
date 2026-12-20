// src/i18n/messages.ts
import {
  configureFolioMessageAssets,
  FolioMessageCatalogError,
  getLoadedFolioMessages,
  loadFolioMessages,
  preloadFolioMessages
} from "./loadMessages.js";
import { isFolioLocale } from "./locales.js";
import { messages as english } from "./messages/en.gen.js";
import { FOLIO_LOCALES } from "./messages/locales.js";
var getFolioMessages = (locale) => getLoadedFolioMessages(locale) ?? english;
export {
  FOLIO_LOCALES,
  FolioMessageCatalogError,
  configureFolioMessageAssets,
  getFolioMessages,
  isFolioLocale,
  loadFolioMessages,
  preloadFolioMessages
};
