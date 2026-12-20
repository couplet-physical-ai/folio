/**
 * Numbering instances the editor defines itself.
 *
 * A list command in a document with no list of the requested kind has nothing
 * to reference: the package may have no numbering part at all. The command
 * then defines one, an `w:abstractNum` built from {@link templateLevel}
 * plus the `w:num` naming it, as a word processor does when a list is
 * started in a document without lists.
 *
 * The definition lives in two places without being stored twice. While the
 * document is edited, the paragraphs that reference the instance carry the
 * rendering it resolved to (`listAbstractNumId`, `listNumFmt`,
 * `listMarkerTemplate`, `listStartOverride`, …), and those attrs travel with
 * the paragraph through undo, collaboration and every save path.
 * {@link completeListNumbering} turns them back into the definition wherever
 * the package's own numbering has no entry for the id. The rendering states
 * the customized format and start of each level a command minted.
 */
import type { ListRendering, NumberFormat, NumberingDefinitions } from "../types/document.js";
import { type NumberingIdsInUse } from "./numberingIds.js";
/** The two kinds of list a command can create. */
export declare const LIST_KINDS: readonly ["bullet", "numbered"];
export type ListKind = (typeof LIST_KINDS)[number];
/** What a list level counts in and how its marker reads. */
export type ListLevelFormat = {
    numFmt: NumberFormat;
    /** `w:lvlText`, e.g. `%1.` or `%1)`. */
    lvlText: string;
};
/** The appearance and start of one level in a new list. */
export type NewListDefinition = {
    kind: ListKind;
    format?: ListLevelFormatPatch | undefined;
    start?: number | undefined;
    level?: number | undefined;
};
type ListLevelFormatPatch = {
    numFmt?: NumberFormat | undefined;
    lvlText?: string | undefined;
};
type MintedListInstance = {
    definitions: NumberingDefinitions;
    numId: number;
};
/**
 * Define a new list: a new `w:abstractNum` of the requested kind and the
 * `w:num` naming it. `definitions` must already hold every instance the
 * story references (see {@link completeListNumbering}), and `elsewhere` the
 * ids the package's other stories define, so the new ids collide with none of
 * them.
 */
export declare const mintListInstance: (definitions: NumberingDefinitions | null | undefined, { kind, format, start, level }: NewListDefinition, elsewhere: NumberingIdsInUse) => MintedListInstance;
type CloneListInstanceWithFormatOptions = {
    sourceNumId: number;
    level: number;
    numFmt: NumberFormat;
    lvlText?: string | undefined;
    start?: number | undefined;
};
/** Clone a list instance with a full override for one effective level. */
export declare const cloneListInstanceWithFormat: (definitions: NumberingDefinitions | null | undefined, { sourceNumId, level, numFmt, lvlText, start, }: CloneListInstanceWithFormatOptions, elsewhere: NumberingIdsInUse) => MintedListInstance | undefined;
type RestartListInstanceOptions = {
    abstractNumId: number;
    ilvl: number;
    start: number;
};
/**
 * A new `w:num` over an existing `w:abstractNum`, with a `w:startOverride` at
 * `ilvl`: *Restart Numbering* and *Set Numbering Value*. The override is what
 * makes a consumer count the instance on its own rather than continue the
 * other instances of the same definition.
 */
export declare const restartListInstance: (definitions: NumberingDefinitions | null | undefined, { abstractNumId, ilvl, start }: RestartListInstanceOptions, elsewhere: NumberingIdsInUse) => MintedListInstance;
/** One paragraph's numbering reference and the rendering it resolved to. */
export type ListInstanceReference = {
    numId: number;
    ilvl: number;
    rendering: ListRendering;
};
/**
 * Define every instance `references` name that `definitions` does not.
 *
 * A reference the editor resolved carries its rendering, and a rendering is
 * what a minted instance leaves behind; a reference without one (a dangling
 * id read from a file) has no rendering and so is never defined here. Returns
 * `definitions` itself when nothing is missing.
 */
export declare const completeListNumbering: (definitions: NumberingDefinitions | undefined, references: Iterable<ListInstanceReference>) => NumberingDefinitions | undefined;
export {};
