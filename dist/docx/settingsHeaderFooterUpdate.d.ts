/** The on/off children of `w:settings` a caller may set without re-serializing the part. */
export type SettingsOnOffChild = "autoHyphenation" | "doNotHyphenateCaps" | "evenAndOddHeaders" | "trackRevisions" | "updateFields";
/**
 * Set (`true`), clear (`false`) or remove (`undefined`) one on/off child of
 * `w:settings`, at its place in the schema's child order; the rest of the part
 * keeps its bytes. Null means the source is malformed or outside the supported
 * namespace profiles.
 */
export declare const updateSettingsOnOffChild: (xml: string, localName: SettingsOnOffChild, enabled: boolean | undefined) => string | null;
/** Null means the source is malformed or outside the supported namespace profiles. */
export declare const updateEvenAndOddHeaders: (xml: string, enabled: boolean | undefined) => string | null;
