// src/content-controls/sdtDate.ts
import { formatDate } from "../docx/fieldParser.js";
import { DEFAULT_FIELD_LOCALE, UTC_TIME_ZONE } from "../fields/fieldClock.js";
var SDT_DATE_RE = /^(?<year>\d{4})-(?<month>\d{2})-(?<day>\d{2})(?:[Tt](?<hours>\d{2}):(?<minutes>\d{2})(?::(?<seconds>\d{2})(?:\.\d+)?)?)?(?:[Zz]|[+-]\d{2}:?\d{2})?$/u;
var parseSdtDate = (iso) => {
  const groups = SDT_DATE_RE.exec(iso)?.groups;
  if (groups === undefined) {
    const parsed = new Date(iso);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }
  const year = Number(groups["year"]);
  const month = Number(groups["month"]);
  const day = Number(groups["day"]);
  const hours = groups["hours"] ? Number(groups["hours"]) : 0;
  const minutes = groups["minutes"] ? Number(groups["minutes"]) : 0;
  const seconds = groups["seconds"] ? Number(groups["seconds"]) : 0;
  const candidate = new Date(Date.UTC(year, month - 1, day, hours, minutes, seconds));
  return candidate.getUTCFullYear() === year && candidate.getUTCMonth() === month - 1 && candidate.getUTCDate() === day && candidate.getUTCHours() === hours && candidate.getUTCMinutes() === minutes && candidate.getUTCSeconds() === seconds ? candidate : null;
};
var formatSdtDateBody = (isoDate, dateFormat) => {
  if (!dateFormat) {
    return isoDate;
  }
  const parsed = parseSdtDate(isoDate);
  return parsed === null ? isoDate : formatDate({
    instant: parsed,
    timeZone: UTC_TIME_ZONE,
    locale: DEFAULT_FIELD_LOCALE
  }, dateFormat);
};
export {
  formatSdtDateBody
};
