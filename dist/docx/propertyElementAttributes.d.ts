/**
 * Which attributes of a property element the model has a field for.
 *
 * A property element is an attribute bag: `w:ind`, `w:spacing`, `w:framePr`,
 * `w:tab`, a `w:pBdr` side, `w:shd`. The child dispatcher decides them whole —
 * a handler either reads the element or hands back its bytes — and that is
 * exactly as far as it goes. `<w:ind w:leftChars="100"/>` is kept entire
 * because the reader took nothing from it, and `<w:ind w:left="720"
 * w:leftChars="100"/>` is modelled and loses the character unit, because the
 * reader took something. The census measures one attribute at a time, so the
 * second case reported as surviving.
 *
 * The fix is the attribute remainder that `w:p`'s `w:rsid*` attributes already
 * ride, applied one level down: every attribute with no model field is kept on
 * the record, decided on the resolved local name, written back by
 * `serializePreservedAttributes`. The remainder predicate has to be derived
 * from the model rather than hand-listed, or it is a mirror of the reader and
 * drifts the first time a field is added — so each table below is
 * `as const satisfies ModelledAttributes<…>` over the record's own fields, and
 * a field that gains no entry does not compile.
 *
 * The tables live together, in a module with no runtime dependencies, because
 * three callers consult them: the reader (to compute the remainder), and the
 * container-survival census (to state a subject attribute beside a modelled
 * sibling, which is what catches a whole-or-nothing reader at all). The writer
 * needs no copy: it hands the fragments it is about to emit to
 * `serializePreservedAttributes`, which drops a remainder entry that would
 * spell one of them again.
 *
 * A field may name more than one attribute. `ParagraphFormatting.indentLeft`
 * is filled from `w:left` or from the Strict `w:start`, and both have to be
 * out of the remainder or a save writes the same indent twice under two
 * spellings.
 */
/**
 * The attributes one record's fields are read from, keyed by field.
 *
 * `Record`, never `Partial<Record>`: the key set is the record's own fields,
 * so a field that has no attribute to name has to say so with an empty list
 * rather than by being absent.
 */
export type ModelledAttributes<Field extends string> = Readonly<Record<Field, string | readonly string[]>>;
/**
 * `w:ind`. `hangingIndent` is the sign of `indentFirstLine` rather than a
 * value of its own, so both name the attribute pair that carries it.
 */
export declare const INDENTATION_ATTRIBUTES: {
    readonly indentLeft: readonly ["left", "start"];
    readonly indentRight: readonly ["right", "end"];
    readonly indentFirstLine: readonly ["firstLine", "hanging"];
    readonly hangingIndent: "hanging";
};
/**
 * `w:spacing`. `spacingExplicit` records which of the two sides the paragraph
 * stated itself; it is derived from them and reads no attribute of its own.
 */
export declare const SPACING_ATTRIBUTES: {
    readonly spaceBefore: "before";
    readonly spaceAfter: "after";
    readonly lineSpacing: "line";
    readonly lineSpacingRule: "lineRule";
    readonly beforeAutospacing: "beforeAutospacing";
    readonly afterAutospacing: "afterAutospacing";
    readonly spacingExplicit: readonly [];
};
export declare const FRAME_ATTRIBUTES: {
    readonly dropCap: "dropCap";
    readonly lines: "lines";
    readonly width: "w";
    readonly height: "h";
    readonly hSpace: "hSpace";
    readonly vSpace: "vSpace";
    readonly hAnchor: "hAnchor";
    readonly vAnchor: "vAnchor";
    readonly x: "x";
    readonly y: "y";
    readonly xAlign: "xAlign";
    readonly yAlign: "yAlign";
    readonly wrap: "wrap";
};
export declare const TAB_STOP_ATTRIBUTES: {
    readonly position: "pos";
    readonly alignment: "val";
    readonly leader: "leader";
};
/**
 * `CT_Border`. The five art relationship ids are in the relationships
 * namespace; the remainder decides on the local name, so naming them here
 * keeps a `r:topLeft` out of it.
 */
export declare const BORDER_ATTRIBUTES: {
    readonly style: "val";
    readonly color: readonly ["color", "themeColor", "themeTint", "themeShade"];
    readonly size: "sz";
    readonly space: "space";
    readonly shadow: "shadow";
    readonly frame: "frame";
    readonly artRelationshipId: "id";
    readonly topLeftArtRelationshipId: "topLeft";
    readonly topRightArtRelationshipId: "topRight";
    readonly bottomLeftArtRelationshipId: "bottomLeft";
    readonly bottomRightArtRelationshipId: "bottomRight";
};
/** `CT_Shd`: direct, theme, modifier, and pattern attributes all have model fields. */
export declare const SHADING_ATTRIBUTES: {
    readonly color: readonly ["color", "themeColor", "themeTint", "themeShade"];
    readonly fill: readonly [
        "fill",
        "themeFill",
        "themeFillTint",
        "themeFillShade"
    ];
    readonly pattern: "val";
};
/**
 * The same tables by the complex type whose attributes they answer for, in
 * the order the model declares the fields.
 *
 * The census reads this: to catch a whole-or-nothing reader it has to state
 * the subject attribute *beside* one the element models, and which one that
 * is has to come from the model rather than from a list in the census. The
 * first entry is the one it picks.
 */
export declare const PROPERTY_ELEMENT_ATTRIBUTES: {
    readonly CT_Ind: {
        readonly indentLeft: readonly ["left", "start"];
        readonly indentRight: readonly ["right", "end"];
        readonly indentFirstLine: readonly ["firstLine", "hanging"];
        readonly hangingIndent: "hanging";
    };
    readonly CT_Spacing: {
        readonly spaceBefore: "before";
        readonly spaceAfter: "after";
        readonly lineSpacing: "line";
        readonly lineSpacingRule: "lineRule";
        readonly beforeAutospacing: "beforeAutospacing";
        readonly afterAutospacing: "afterAutospacing";
        readonly spacingExplicit: readonly [];
    };
    readonly CT_FramePr: {
        readonly dropCap: "dropCap";
        readonly lines: "lines";
        readonly width: "w";
        readonly height: "h";
        readonly hSpace: "hSpace";
        readonly vSpace: "vSpace";
        readonly hAnchor: "hAnchor";
        readonly vAnchor: "vAnchor";
        readonly x: "x";
        readonly y: "y";
        readonly xAlign: "xAlign";
        readonly yAlign: "yAlign";
        readonly wrap: "wrap";
    };
    readonly CT_TabStop: {
        readonly position: "pos";
        readonly alignment: "val";
        readonly leader: "leader";
    };
    readonly CT_Border: {
        readonly style: "val";
        readonly color: readonly ["color", "themeColor", "themeTint", "themeShade"];
        readonly size: "sz";
        readonly space: "space";
        readonly shadow: "shadow";
        readonly frame: "frame";
        readonly artRelationshipId: "id";
        readonly topLeftArtRelationshipId: "topLeft";
        readonly topRightArtRelationshipId: "topRight";
        readonly bottomLeftArtRelationshipId: "bottomLeft";
        readonly bottomRightArtRelationshipId: "bottomRight";
    };
    readonly CT_Shd: {
        readonly color: readonly ["color", "themeColor", "themeTint", "themeShade"];
        readonly fill: readonly [
            "fill",
            "themeFill",
            "themeFillTint",
            "themeFillShade"
        ];
        readonly pattern: "val";
    };
};
/** Every attribute local name a table names, flattened, in field order. */
export declare const modelledAttributeNames: (modelled: ModelledAttributes<string>) => readonly string[];
