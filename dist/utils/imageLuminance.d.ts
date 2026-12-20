export type ImageLuminance = {
    brightness?: number | null;
    contrast?: number | null;
};
/** Clamp a finite percentage to the range accepted by DrawingML `a:lum`. */
export declare const normalizeImageLuminancePercent: (value: number) => number;
/**
 * Convert DrawingML brightness and contrast percentages into Word's single
 * linear per-channel transfer, expressed as CSS filters without an
 * intermediate clamp changing the result.
 */
export declare const imageLuminanceFilter: ({ brightness, contrast, }: ImageLuminance) => string | undefined;
