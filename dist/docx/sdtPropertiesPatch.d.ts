/**
 * The modelled interactive state, written into the control-kind element.
 *
 * `w:date`, `w:dropDownList`, `w:comboBox` and `w14:checkbox` are kept as
 * bytes: each carries children and attributes {@link SdtProperties} has no
 * field for — a calendar and a locale, a gallery, the two checkbox glyphs —
 * and rebuilding one from the model would drop them. But four of their values
 * *are* modelled, because a user changes them: the checkbox state, the bound
 * date, the display format and the chosen list value. The model wins for
 * those four; the element keeps everything else.
 *
 * This is the one place the two halves meet, and it runs inside the one
 * `w:sdtPr` writer rather than beside it.
 */
import type { SdtProperties } from "../types/document.js";
/**
 * The control-kind element with the modelled interactive state written in.
 *
 * Pure: returns a new string; the input is not modified. A kind the model
 * states nothing interactive about comes back unchanged.
 */
export declare const withModelledControlState: (xml: string, props: SdtProperties) => string;
