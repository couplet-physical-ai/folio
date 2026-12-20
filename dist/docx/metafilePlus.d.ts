export declare const EMF_PLUS_SIGNATURE = 726027589;
export declare const EMF_PLUS_HEADER = 16385;
type PlusStream = {
    comments: readonly DataView[];
    origin: {
        left: number;
        top: number;
    };
    maxCoordinate: number;
    maxShapes: number;
    maxRecords: number;
};
/** MS-EMFPLUS 2.3.4. Fill records share the same Rect/RectF encoding.
 * Decode only complete streams in device coordinates with opaque inline
 * brushes. A transform, object reference or other drawing needs full playback.
 */
export declare const renderPlusStream: ({ comments, origin, maxCoordinate, maxShapes, maxRecords, }: PlusStream) => string[] | null;
export {};
