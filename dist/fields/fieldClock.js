// src/fields/fieldClock.ts
import { Result, TaggedError } from "better-result";
var UTC_TIME_ZONE = "UTC";
var DEFAULT_FIELD_TIME_ZONE = UTC_TIME_ZONE;
var DEFAULT_FIELD_LOCALE = "en-US";
var DEFAULT_FIELD_CLOCK = {
  instant: new Date(0),
  timeZone: DEFAULT_FIELD_TIME_ZONE,
  locale: DEFAULT_FIELD_LOCALE
};
var FieldClockErrorBase = TaggedError("FieldClockError");

class FieldClockError extends FieldClockErrorBase {
}
var createFieldClock = (clock) => {
  if (Number.isNaN(clock.instant.getTime())) {
    return Result.err(new FieldClockError({ message: "the field clock's instant is invalid" }));
  }
  return Result.try({
    try: () => {
      new Intl.DateTimeFormat(clock.locale, { timeZone: clock.timeZone });
      return clock;
    },
    catch: (cause) => new FieldClockError({
      message: `the field clock's time zone ${JSON.stringify(clock.timeZone)} or locale ${JSON.stringify(clock.locale)} is not one this runtime reads`,
      cause
    })
  });
};
var environmentFieldClock = () => {
  let options;
  const resolve = () => options ??= new Intl.DateTimeFormat().resolvedOptions();
  return {
    instant: new Date,
    get timeZone() {
      return resolve().timeZone;
    },
    get locale() {
      return resolve().locale;
    }
  };
};
var ZONED_PARTS = {
  year: "numeric",
  month: "numeric",
  day: "numeric",
  hour: "numeric",
  minute: "numeric",
  second: "numeric",
  hourCycle: "h23"
};
var zonedTime = ({ instant, timeZone }) => {
  const parts = new Intl.DateTimeFormat("en-US", {
    ...ZONED_PARTS,
    timeZone
  }).formatToParts(instant);
  const read = (type) => Number(parts.find((part) => part.type === type)?.value);
  const year = read("year");
  const month = read("month");
  const day = read("day");
  return {
    year,
    month,
    day,
    weekday: new Date(Date.UTC(year, month - 1, day)).getUTCDay(),
    hour: read("hour"),
    minute: read("minute"),
    second: read("second")
  };
};
var localeDate = ({ instant, timeZone, locale }) => instant.toLocaleDateString(locale, { timeZone });
var localeTime = ({ instant, timeZone, locale }) => instant.toLocaleTimeString(locale, { timeZone });
export {
  DEFAULT_FIELD_CLOCK,
  DEFAULT_FIELD_LOCALE,
  DEFAULT_FIELD_TIME_ZONE,
  FieldClockError,
  UTC_TIME_ZONE,
  createFieldClock,
  environmentFieldClock,
  localeDate,
  localeTime,
  zonedTime
};
