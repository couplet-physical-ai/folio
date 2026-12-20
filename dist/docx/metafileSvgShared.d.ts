/** Helpers shared by the fail-closed EMF and WMF SVG renderers. */
export type MetafilePoint = {
    x: number;
    y: number;
};
type TransformMetafilePointOptions = {
    point: MetafilePoint;
    windowOrigin: MetafilePoint;
    windowExtent: MetafilePoint;
    viewportOrigin: MetafilePoint;
    viewportExtent: MetafilePoint;
    outputOrigin: MetafilePoint;
    maxCoordinate: number;
};
export declare const transformMetafilePoint: ({ point, windowOrigin, windowExtent, viewportOrigin, viewportExtent, outputOrigin, maxCoordinate, }: TransformMetafilePointOptions) => MetafilePoint | undefined;
type MetafilePenWidthOptions = {
    /** Logical width; zero draws one device unit wide, as in GDI. */
    width: number;
    windowExtent: MetafilePoint | null;
    viewportExtent: MetafilePoint | null;
    /** How a pen's single width follows a map that scales its axes apart. */
    axisScale: "smaller" | "average";
};
export declare const metafilePenWidth: ({ width, windowExtent, viewportExtent, axisScale, }: MetafilePenWidthOptions) => number | undefined;
export declare const metafileNumberText: (value: number) => string;
export declare const metafileColorRefToCss: (color: number) => string;
type AssembleMetafileSvgOptions = {
    width: number;
    height: number;
    elements: readonly string[];
    maxCharacters: number;
};
export declare const assembleMetafileSvg: ({ width, height, elements, maxCharacters, }: AssembleMetafileSvgOptions) => string | null;
export {};
