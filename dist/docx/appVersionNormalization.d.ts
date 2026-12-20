declare const AppVersionSchemaErrorBase: TaggedErrorClass<"AppVersionSchemaError">;
/**
 * Keep the application version a package states about itself in the form the
 * schema gives it.
 *
 * `AppVersion` in the extended-properties part is `XX.YYYY`: a one- or
 * two-digit integer, a dot, and four digits. Producers exist that write a
 * three-part version there instead, and folio copies `docProps/app.xml`
 * through verbatim when it saves a document it did not create — so a package
 * can carry a value with two dots in, and a save that copies it out hands a
 * consumer a package it refuses to open at all.
 *
 * {@link appVersionInSchemaForm} is the one mapping, and it is a pure function
 * of the value alone: it keeps the leading integer where the value opens with
 * one the form allows, and writes the build digits the form requires. Nothing
 * else in the part is touched, and a package that carries no extended
 * properties keeps carrying none — synthesizing metadata a document never
 * stated is a different decision.
 */
import { type TaggedErrorClass } from "better-result";
/**
 * A value reached the package that the schema form does not accept.
 *
 * The normalization hands every value it writes to one choke point, which
 * throws this rather than letting the package go out carrying a version a
 * consumer refuses.
 */
export declare class AppVersionSchemaError extends AppVersionSchemaErrorBase<{
    message: string;
    appVersion: string;
}> {
}
/**
 * `value` when it already fits, and a value derived from it when it does not.
 *
 * The derivation reads the value and nothing else — not the package, not the
 * clock, not folio's own version — so two saves of one document state the same
 * application version.
 */
export declare const appVersionInSchemaForm: (value: string) => string;
/**
 * Rewrite the application version an extended-properties part states.
 *
 * Returns the part unchanged when the value already fits and when the part
 * states no version at all, so a save of a document that never carried a
 * malformed one is byte-identical.
 */
export declare const normalizeAppVersionInExtendedProperties: (xml: string) => string;
export {};
