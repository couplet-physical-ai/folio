export declare const HORIZONTAL_RULER_HEIGHT_PX = 22;
type RulerBounds = {
    min: number;
    max: number;
};
type HorizontalRulerBoundsOptions = {
    pageWidth: number;
    leftMargin: number;
    rightMargin: number;
    leftIndent: number;
    rightIndent: number;
};
/** Existing pointer bounds, shared with the keyboard controls. */
export declare function getHorizontalRulerBounds({ pageWidth, leftMargin, rightMargin, leftIndent, rightIndent, }: HorizontalRulerBoundsOptions): {
    leftMargin: {
        min: number;
        max: number;
    };
    rightMargin: {
        min: number;
        max: number;
    };
    firstLineIndent: {
        min: number;
        max: number;
    };
    leftIndent: {
        min: number;
        max: number;
    };
    rightIndent: {
        min: number;
        max: number;
    };
};
type VerticalRulerBoundsOptions = {
    pageHeight: number;
    topMargin: number;
    bottomMargin: number;
};
export declare function getVerticalRulerBounds({ pageHeight, topMargin, bottomMargin, }: VerticalRulerBoundsOptions): {
    topMargin: {
        min: number;
        max: number;
    };
    bottomMargin: {
        min: number;
        max: number;
    };
};
/** Clamp pointer values without expanding the range to authored outliers. */
export declare function clampRulerValue(value: number, { min, max }: RulerBounds): number;
type RulerControlOptions = {
    value: number;
    min: number;
    max: number;
    unit: "inch" | "cm";
    onChange?: ((value: number) => void) | undefined;
};
/** Shared value and keyboard contract for ruler margin and indent handles. */
export declare function createRulerControl({ value, min, max, unit, onChange, }: RulerControlOptions): {
    attributes: {
        role: "slider" | undefined;
        tabIndex: number | undefined;
        "aria-valuenow": number | undefined;
        "aria-valuemin": number | undefined;
        "aria-valuemax": number | undefined;
        "aria-valuetext": string | undefined;
    };
    onKeyDown(event: Pick<KeyboardEvent, "key" | "altKey" | "ctrlKey" | "metaKey" | "preventDefault" | "stopPropagation">): void;
};
export {};
