/**
 * Strict reading of the plain objects public entries take: the document
 * operation batch, XML patch proposals, and the options objects of the
 * reviewer's edit and review entries. An object is held to exactly the keys
 * its type declares; a key the entry does not read is refused rather than
 * ignored, because an ignored option silently changes what the call does
 * (a `mode` put in the options instead of the batch applies tracked changes).
 */
import { type TaggedErrorClass } from "better-result";
export declare const isPlainObject: (value: unknown) => value is Record<string, unknown>;
/** The first own key of `value` outside `allowedKeys`. */
export declare const findUnexpectedKey: (value: Record<string, unknown>, allowedKeys: readonly string[]) => string | undefined;
declare const InvalidFolioOptionsErrorBase: TaggedErrorClass<"InvalidFolioOptionsError">;
/**
 * An options object a public entry refused: an unknown key, a missing
 * required key, or a value outside its domain. Nothing was applied.
 */
export declare class InvalidFolioOptionsError extends InvalidFolioOptionsErrorBase<{
    message: string;
    /** The entry the options were passed to. */
    entry: string;
    path: string;
    reason: string;
}> {
}
/** A value domain, and how a refusal names it. */
type FolioOptionRule = {
    readonly kind: "value";
    readonly expected: string;
    readonly accepts: (value: unknown) => boolean;
} | {
    readonly kind: "object";
    readonly fields: FolioOptionFieldsShape;
};
type FolioOptionPresence = "required" | "optional";
type FolioOptionField<Presence extends FolioOptionPresence = FolioOptionPresence> = {
    readonly presence: Presence;
    readonly rule: FolioOptionRule;
};
type FolioOptionFieldsShape = Readonly<Record<string, FolioOptionField>>;
/** `"optional"` when any member of `T` may omit `K`. */
type PresenceOf<T, K extends PropertyKey> = "optional" extends (T extends unknown ? K extends keyof T ? Partial<Pick<T, K>> extends Pick<T, K> ? "optional" : "required" : "optional" : never) ? "optional" : "required";
type KeysOfAnyMember<T> = T extends unknown ? keyof T : never;
/**
 * One field per key of `T`, each marked required or optional as `T` marks
 * it. Declare a spec's fields with `as const satisfies FolioOptionFields<T>`:
 * a key added to `T` without a field, a field for a key `T` lacks, and a
 * presence that disagrees with `T` all fail to compile.
 */
export type FolioOptionFields<T> = {
    readonly [K in KeysOfAnyMember<T>]-?: FolioOptionField<PresenceOf<T, K>>;
};
/** Where and why {@link FolioOptionsSpec.refine} refuses a combination. */
type FolioOptionsRefusal = {
    readonly path: string;
    readonly reason: string;
};
export type FolioOptionsSpec = {
    /** The entry as a refusal names it, e.g. `FolioDocxReviewer.save`. */
    readonly entry: string;
    readonly fields: FolioOptionFieldsShape;
    /** Keys that belong somewhere else, with what to do instead. */
    readonly misplaced?: Readonly<Record<string, string>>;
    /** A rule over several fields, run once every field passed. */
    readonly refine?: (value: Readonly<Record<string, unknown>>) => FolioOptionsRefusal | null;
};
export declare const requiredOption: (rule: FolioOptionRule) => FolioOptionField<"required">;
export declare const optionalOption: (rule: FolioOptionRule) => FolioOptionField<"optional">;
export declare const valueRule: (expected: string, accepts: (value: unknown) => boolean) => FolioOptionRule;
export declare const objectRule: (fields: FolioOptionFieldsShape) => FolioOptionRule;
/**
 * One of a string union's members. Pass the union's total map
 * (`as const satisfies Record<Union, true>`), so a member added to the union
 * must be added here.
 */
export declare const memberRule: (domain: Readonly<Record<string, true>>) => FolioOptionRule;
export declare const STRING_OPTION_RULE: FolioOptionRule;
export declare const BOOLEAN_OPTION_RULE: FolioOptionRule;
/**
 * Refuse an options object that is not exactly what `spec` declares, with
 * an {@link InvalidFolioOptionsError} naming the path and what to pass.
 * Valid options are left as they are.
 */
export declare const assertFolioOptions: (spec: FolioOptionsSpec, value: unknown) => void;
export {};
