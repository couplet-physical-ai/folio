/**
 * What a `w:tblLook` actually asks for.
 *
 * `CT_TblLook` states the same six facts twice: once as `w:val`, an
 * `ST_ShortHexNumber` bitmask, and once as an attribute per flag. `w:val` is
 * the older spelling and is all a pre-ECMA-376-2nd-edition producer writes, so
 * a reader that looks only at the flags renders such a table with no
 * conditional formatting at all.
 *
 * The model keeps both, exactly as authored, because absence, an explicit `0`
 * and an explicit `1` are three different documents. Resolving them into the
 * one answer a consumer wants — "is first-row formatting on?" — happens here
 * and nowhere else.
 */
import type { ExhaustiveFields, RecordField, TableLook } from "../types/document.js";
import type { DeepReadonly } from "../types/documentModel.js";
/**
 * Every flag, in the order `CT_TblLook` declares them.
 *
 * The reader and the serializer both walk this, so the attributes go back out
 * in the order they came in.
 */
export declare const TABLE_LOOK_FLAGS: readonly ["firstRow", "lastRow", "firstColumn", "lastColumn", "noHBand", "noVBand"];
export type TableLookFlag = (typeof TABLE_LOOK_FLAGS)[number];
/** The bit of `w:val` each flag restates (ECMA-376 §17.4.57). */
export declare const TABLE_LOOK_BITS: {
    readonly firstRow: 32;
    readonly lastRow: 64;
    readonly firstColumn: 128;
    readonly lastColumn: 256;
    readonly noHBand: 512;
    readonly noVBand: 1024;
};
/**
 * Every flag, decided.
 *
 * Binding the record to `TableLook`'s own keys is the totality gate: a flag
 * added to the model that {@link TABLE_LOOK_FLAGS} does not list makes this
 * alias fail its constraint, so the module stops compiling rather than letting
 * a flag ship with no bit, no read order and no resolution.
 */
export type ResolvedTableLook = ExhaustiveFields<Record<TableLookFlag, boolean>, Exclude<RecordField<TableLook>, "val">>;
/**
 * Resolve a `w:tblLook` to the six answers a consumer can act on.
 *
 * Precedence is the flag the author stated, then the matching bit of `w:val`,
 * then off. The attribute form wins because it is the later spelling of the
 * same fact: a producer that writes both and disagrees means the flags, and a
 * producer that writes only `w:val` still gets its banding and its header row.
 */
export declare const resolveTableLook: (look: DeepReadonly<TableLook> | undefined) => ResolvedTableLook;
type SetTableLookFlagsOptions = {
    look: TableLook | undefined;
    /**
     * The flags to state. A flag left out keeps whatever the author said, which
     * may be nothing; this is a patch over the authored value, not a decision
     * per flag, so `Partial` is the honest type.
     */
    flags: Readonly<Partial<ResolvedTableLook>>;
};
/**
 * State flags on a `w:tblLook`, leaving `w:val` as the author wrote it.
 *
 * The attribute form is what {@link resolveTableLook} reads first, so stating a
 * flag is enough to change the table. Re-encoding `w:val` instead would rewrite
 * the bits outside the six modelled here — the bitmask is 16 bits wide and the
 * format reserves the rest — and folio has nothing to put there.
 */
export declare const setTableLookFlags: ({ look, flags, }: SetTableLookFlagsOptions) => TableLook;
export {};
