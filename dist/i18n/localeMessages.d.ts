import type { FolioMessages } from "./messages.js";
/**
 * A locale's catalog from its strings alone, in the order the English
 * catalog holds its keys: every catalog has the English catalog's shape, so
 * the shape ships once and each locale carries only its strings. A locale
 * entry reads no other locale and no package.
 */
export declare const localeMessages: (values: readonly string[]) => FolioMessages;
