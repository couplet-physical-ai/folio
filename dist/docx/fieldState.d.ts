/**
 * `@w:fldLock` and `@w:dirty`, the two `ST_OnOff` attributes every field form
 * carries.
 *
 * A simple field states them on `<w:fldSimple>`; a complex field states them on
 * the `<w:fldChar w:fldCharType="begin"/>` that opens it, and folio hoists them
 * from there onto the assembled `ComplexField`. Neither attribute has an XSD
 * default, so a field states one of three things about each: nothing, an
 * explicit off, an explicit on. `w:dirty="0"` on a field inside a `TOC` result
 * is the case that matters: it says "do not recompute this", which is not what
 * an absent attribute says.
 *
 * Three readers and three writers had drifted into the same `=== true` /
 * truthiness collapse, so both directions live here instead.
 */
import { type XmlElement } from "./xmlParser.js";
/** What a field element states about its lock and dirty flags. */
export type FieldState = {
    fldLock?: boolean;
    dirty?: boolean;
};
/** Read both attributes off a `w:fldSimple` or `w:fldChar`, keeping an explicit off. */
export declare const parseFieldState: (element: XmlElement) => FieldState;
/**
 * The stated flags of a field, without the rest of it.
 *
 * The complex-field assembly carries the begin `w:fldChar`'s state across the
 * runs between `begin` and `end`, and this is the one place that knows which
 * fields that state is made of.
 */
export declare const fieldStateOf: ({ fldLock, dirty }: FieldState) => FieldState;
/**
 * The attributes to write for a field's stated flags, in schema order.
 *
 * `1`/`0` is what Word writes and what the table, section and border
 * serializers write.
 */
export declare const fieldStateAttributes: ({ fldLock, dirty, }: FieldState) => string[];
