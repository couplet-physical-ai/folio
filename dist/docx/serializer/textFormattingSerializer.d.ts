import type { ExhaustiveFields, ShadingProperties, TextFormatting } from "../../types/document.js";
import type { DeclaredChild } from "../containerChildren.gen.js";
type ClassifiedShadingField = "color" | "fill" | "pattern" | "preservedAttributes";
type ExhaustiveShadingProperties = ExhaustiveFields<ShadingProperties, ClassifiedShadingField>;
type ClassifiedTextFormattingField = "bold" | "boldCs" | "italic" | "italicCs" | "underline" | "strike" | "doubleStrike" | "vertAlign" | "smallCaps" | "allCaps" | "hidden" | "noProof" | "color" | "highlight" | "shading" | "fontSize" | "fontSizeCs" | "fontFamily" | "language" | "spacing" | "position" | "scale" | "kerning" | "effect" | "emphasisMark" | "emboss" | "imprint" | "outline" | "shadow" | "rtl" | "cs" | "styleId" | "preserved";
type ExhaustiveTextFormatting = ExhaustiveFields<TextFormatting, ClassifiedTextFormattingField>;
/**
 * A child of this `w:rPr` that another record owns, named by its declared
 * child so the sequence places it.
 *
 * A run's `w:rPrChange` and the paragraph mark's revision and `w:specVanish`
 * are read by the run's and the paragraph's own records, so they arrive here
 * as markup rather than as a field. Naming each one means the schema decides
 * where it goes, exactly as it does for the modelled children.
 */
type OwnedRunPropertyChild = readonly [
    name: DeclaredChild<"run-properties">,
    xml: string
];
/**
 * Serialize shading properties (w:shd)
 */
export declare function serializeShading(shading: ExhaustiveShadingProperties | undefined): string;
/**
 * The single `w:rPr` writer.
 *
 * A run, the paragraph mark, a style, a numbering level and the snapshot
 * inside either kind of `w:rPrChange` all write their run properties through
 * here, so none of them can grow its own order or its own idea of which
 * children exist. `EG_RPrBase` is an `xsd:choice` referenced
 * `maxOccurs="unbounded"`, so a `w:rPr` in any order is valid and the order
 * below is a canonical form rather than a validity rule: it is the one Word
 * writes, and writing it from the generated declared-child list is what stops
 * two of folio's serializers from disagreeing. The restatement is what
 * drifted, and it is why folio wrote `w:vanish` before `w:noProof` while the
 * schema declares the reverse.
 *
 * @param owned children a sibling record holds; see {@link OwnedRunPropertyChild}
 */
export declare function serializeTextFormatting(input: ExhaustiveTextFormatting | undefined, owned?: readonly OwnedRunPropertyChild[]): string;
export {};
