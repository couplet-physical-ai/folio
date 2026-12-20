/**
 * GENERATED FILE — do not edit.
 *
 * The WordprocessingML names ECMA-376 Part 1 spells by writing direction and
 * Part 4 spells by physical side, derived from the cited list in
 * `specifications/strict-names/renames.ts` and the committed schema graph by
 * `scripts/generate-strict-names.ts`. Regenerate with:
 *
 *   bun run generate:strict-names
 *
 * A key is the complex type the name belongs to — the element's own type, or
 * the attribute's owner — then the local name, marked `@` for an attribute.
 * The comment above each entry names the types that declare the pair.
 */
/** What folio writes for a name a Strict producer spelled by writing direction. */
export declare const TRANSITIONAL_NAME_BY_STRICT_NAME: {
    readonly "CT_Border end": "right";
    readonly "CT_Border start": "left";
    readonly "CT_Ind @end": "right";
    readonly "CT_Ind @endChars": "rightChars";
    readonly "CT_Ind @start": "left";
    readonly "CT_Ind @startChars": "leftChars";
    readonly "CT_TblWidth end": "right";
    readonly "CT_TblWidth start": "left";
};
/** A name Part 1 renamed, keyed by the complex type it belongs to. */
export type StrictName = keyof typeof TRANSITIONAL_NAME_BY_STRICT_NAME;
/** The same keys as a list, so a consumer can walk them without widening them. */
export declare const STRICT_NAMES: readonly ["CT_Border end", "CT_Border start", "CT_Ind @end", "CT_Ind @endChars", "CT_Ind @start", "CT_Ind @startChars", "CT_TblWidth end", "CT_TblWidth start"];
/** What a Strict producer may have written where folio writes the Transitional name. */
export declare const STRICT_NAMES_BY_TRANSITIONAL_NAME: {
    readonly "CT_Border left": readonly ["start"];
    readonly "CT_Border right": readonly ["end"];
    readonly "CT_Ind @left": readonly ["start"];
    readonly "CT_Ind @leftChars": readonly ["startChars"];
    readonly "CT_Ind @right": readonly ["end"];
    readonly "CT_Ind @rightChars": readonly ["endChars"];
    readonly "CT_TblWidth left": readonly ["start"];
    readonly "CT_TblWidth right": readonly ["end"];
};
/** A slot a reader must take in either spelling, keyed the same way. */
export type RenamedSlot = keyof typeof STRICT_NAMES_BY_TRANSITIONAL_NAME;
