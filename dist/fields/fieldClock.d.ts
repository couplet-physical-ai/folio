/**
 * The moment and the place `DATE` and `TIME` fields are read at.
 *
 * A field's text depends on the instant, on the time zone its calendar fields
 * are read in, and, for a field with no `\@` picture, on the locale it is
 * written in. All three are inputs: laying out one package twice with one
 * clock paints the same text, whatever machine or zone the process runs in.
 */
import { Result, type TaggedErrorClass } from "better-result";
export type FieldClock = {
    readonly instant: Date;
    /** IANA time zone, e.g. `Europe/Prague`. */
    readonly timeZone: string;
    /** BCP 47 locale, e.g. `cs-CZ`. */
    readonly locale: string;
};
/** Coordinated Universal Time, as `Intl` names it. */
export declare const UTC_TIME_ZONE = "UTC";
/** The zone a headless caller that names none reads fields in. */
export declare const DEFAULT_FIELD_TIME_ZONE = "UTC";
/** The locale a headless caller that names none writes fields in. */
export declare const DEFAULT_FIELD_LOCALE = "en-US";
/**
 * The clock a headless layout that is given none reads fields with: the Unix
 * epoch, in UTC, in US English. Fixed rather than read from the process, so
 * an omitted clock is a stated input and never the machine's.
 */
export declare const DEFAULT_FIELD_CLOCK: FieldClock;
declare const FieldClockErrorBase: TaggedErrorClass<"FieldClockError">;
export declare class FieldClockError extends FieldClockErrorBase<{
    message: string;
    cause?: unknown;
}> {
}
/** A clock whose instant, zone and locale all read, or the one that does not. */
export declare const createFieldClock: (clock: FieldClock) => Result<FieldClock, FieldClockError>;
/**
 * The clock of the environment a document is being edited in: now, in the
 * zone and locale the runtime reports. The one place an editing host reads
 * them; everything below takes the clock it is handed.
 */
export declare const environmentFieldClock: () => FieldClock;
type ZonedTime = {
    readonly year: number;
    /** 1 to 12. */
    readonly month: number;
    readonly day: number;
    /** 0 for Sunday to 6 for Saturday. */
    readonly weekday: number;
    /** 0 to 23. */
    readonly hour: number;
    readonly minute: number;
    readonly second: number;
};
/** The clock's instant as a wall clock in its zone shows it. */
export declare const zonedTime: ({ instant, timeZone }: FieldClock) => ZonedTime;
/** A `DATE` field with no `\@` picture, as the clock's locale writes a date. */
export declare const localeDate: ({ instant, timeZone, locale }: FieldClock) => string;
/** A `TIME` field with no `\@` picture, as the clock's locale writes a time. */
export declare const localeTime: ({ instant, timeZone, locale }: FieldClock) => string;
export {};
