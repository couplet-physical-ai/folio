/**
 * Reading a slot whose name a Strict producer spells by writing direction.
 *
 * ECMA-376 Part 1 names a horizontal edge `start`/`end` where Part 4 names it
 * `left`/`right`, and Part 4 declares both so a Transitional consumer reads
 * either. folio's model holds one direction and every save writes the physical
 * name, so the tolerance belongs on the way in — once, over the generated
 * table, rather than as a `?? findChild(…, "start")` at each reader. A slot the
 * table does not name is not a renamed slot, and passing one here is a compile
 * error rather than a lookup that silently finds nothing.
 */
import { type RenamedSlot } from "./strictNames.gen.js";
import { type XmlElement } from "./xmlParser.js";
/** A renamed child of `parent`, in whichever spelling the document used. */
export declare const findChildAnySpelling: (parent: XmlElement | null | undefined, slot: RenamedSlot) => XmlElement | null;
/** A renamed attribute's number, in whichever spelling the document used. */
export declare const numericAttributeAnySpelling: (element: XmlElement | null | undefined, slot: RenamedSlot) => number | undefined;
/** Whether the element carries a renamed attribute under either spelling. */
export declare const hasAttributeAnySpelling: (element: XmlElement | null | undefined, slot: RenamedSlot) => boolean;
