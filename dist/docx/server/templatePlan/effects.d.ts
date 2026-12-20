/**
 * Text effects that show nothing.
 *
 * A run's properties can carry text effects of the `w14` extension (`w14:glow`,
 * `w14:shadow`, `w14:reflection`, `w14:textOutline`, `w14:textFill`,
 * `w14:scene3d`, `w14:props3d`). An effect whose values make it invisible
 * still changes how some consumers treat the text: a run with a 3-D scene,
 * even the default one, is drawn as a picture, so its text cannot be found,
 * copied or read aloud in the exported document. Each rule here names the
 * values that make one effect invisible; an effect that meets no rule is
 * left alone.
 */
import { type XmlElement } from "../../xmlParser.js";
import type { DocxTextEffect, DocxTextEffectOwner } from "./types.js";
import { type RawPart, type XmlRange } from "./xml.js";
export type TextEffect = DocxTextEffect;
export type TextEffectOwner = DocxTextEffectOwner;
export declare const TEXT_EFFECTS: readonly TextEffect[];
export type InvisibleEffect = {
    effect: TextEffect;
    owner: TextEffectOwner;
    range: XmlRange;
};
/** The effects of a run's properties that show nothing: the ones the
 *  output is written without. */
export declare const invisibleEffectsOf: (runProperties: XmlElement) => ReadonlySet<XmlElement>;
/** Every text effect of a part that shows nothing, in document order. */
export declare const findInvisibleEffects: ({ root }: RawPart) => InvisibleEffect[];
/**
 * `part` without its text effects that show nothing; every other byte
 * stays. `xml` is the part as it stands when nothing qualifies. Null when
 * the part cannot be rewritten.
 */
export declare const removeInvisibleEffects: (part: RawPart) => {
    xml: string;
    removed: InvisibleEffect[];
} | null;
/** How many of each effect a part lost, for a report. */
export declare const countEffects: (part: string, effects: readonly InvisibleEffect[]) => {
    part: string;
    effect: TextEffect;
    count: number;
}[];
