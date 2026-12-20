// src/docx/appVersionNormalization.ts
import { TaggedError } from "better-result";
var AppVersionSchemaErrorBase = TaggedError("AppVersionSchemaError");
var SCHEMA_FORM = /^\d{1,2}\.\d{4}$/u;
var LEADING_MAJOR = /^\d{1,2}(?!\d)/u;
var DEFAULT_MAJOR = "1";
var CANONICAL_BUILD = "0000";

class AppVersionSchemaError extends AppVersionSchemaErrorBase {
}
var appVersionInSchemaForm = (value) => {
  if (SCHEMA_FORM.test(value)) {
    return value;
  }
  const major = LEADING_MAJOR.exec(value.trim())?.[0] ?? DEFAULT_MAJOR;
  const normalized = `${major}.${CANONICAL_BUILD}`;
  if (!SCHEMA_FORM.test(normalized)) {
    throw new AppVersionSchemaError({
      message: `Derived application version ${normalized} is not of the form XX.YYYY`,
      appVersion: value
    });
  }
  return normalized;
};
var APP_VERSION_ELEMENT = /(<(?:[^\s<>/:]+:)?AppVersion(?:\s[^<>]*)?>)([^<]*)(<\/(?:[^\s<>/:]+:)?AppVersion>)/u;
var normalizeAppVersionInExtendedProperties = (xml) => xml.replace(APP_VERSION_ELEMENT, (whole, open, value, close) => {
  const replacement = appVersionInSchemaForm(value);
  return replacement === value ? whole : `${open}${replacement}${close}`;
});
export {
  AppVersionSchemaError,
  appVersionInSchemaForm,
  normalizeAppVersionInExtendedProperties
};
