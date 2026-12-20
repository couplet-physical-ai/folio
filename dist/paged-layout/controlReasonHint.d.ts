type HintPlacementOptions = {
    control: Pick<DOMRect, "left" | "top" | "bottom">;
    hint: Pick<DOMRect, "width" | "height">;
    viewport: {
        width: number;
        height: number;
    };
};
/** Where the hint's top-left corner goes, in viewport pixels. */
export declare const placeControlReasonHint: ({ control, hint, viewport, }: HintPlacementOptions) => {
    left: number;
    top: number;
};
type AttachControlReasonHintOptions = {
    /** The control the hint explains. */
    control: Element;
    /** The hint element, portaled to the document's body. */
    hint: HTMLElement;
    /** The id of the element inside `hint` holding the reason. */
    reasonId: string;
};
/**
 * Wires `hint` to `control` and describes the control by the element
 * `reasonId` names. Returns the teardown, which removes only what this call
 * added.
 */
export declare const attachControlReasonHint: ({ control, hint, reasonId, }: AttachControlReasonHintOptions) => (() => void);
export {};
