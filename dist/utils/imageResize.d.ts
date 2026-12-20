declare const IMAGE_RESIZE_HANDLE_VALUES: readonly ["nw", "ne", "se", "sw", "n", "s", "e", "w"];
export type ImageResizeHandle = (typeof IMAGE_RESIZE_HANDLE_VALUES)[number];
export declare const IMAGE_RESIZE_HANDLES: readonly ImageResizeHandle[];
type ImageResizeOptions = {
    handle: ImageResizeHandle;
    deltaX: number;
    deltaY: number;
    startWidth: number;
    startHeight: number;
    aspect: "locked" | "free";
};
export declare const calculateResizedImageDimensions: ({ handle, deltaX, deltaY, startWidth, startHeight, aspect, }: ImageResizeOptions) => {
    width: number;
    height: number;
};
export {};
