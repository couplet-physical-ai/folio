declare const RASTER_SIGNATURES: readonly [{
    readonly mimeType: "image/png";
    readonly chunks: readonly [{
        readonly offset: 0;
        readonly bytes: readonly [137, 80, 78, 71];
    }];
}, {
    readonly mimeType: "image/jpeg";
    readonly chunks: readonly [{
        readonly offset: 0;
        readonly bytes: readonly [255, 216];
    }];
}, {
    readonly mimeType: "image/gif";
    readonly chunks: readonly [{
        readonly offset: 0;
        readonly bytes: readonly [71, 73, 70, 56];
    }];
}, {
    readonly mimeType: "image/bmp";
    readonly chunks: readonly [{
        readonly offset: 0;
        readonly bytes: readonly [66, 77];
    }];
}, {
    readonly mimeType: "image/webp";
    readonly chunks: readonly [{
        readonly offset: 0;
        readonly bytes: readonly [82, 73, 70, 70];
    }, {
        readonly offset: 8;
        readonly bytes: readonly [87, 69, 66, 80];
    }];
}, {
    readonly mimeType: "image/tiff";
    readonly chunks: readonly [{
        readonly offset: 0;
        readonly bytes: readonly [73, 73, 42, 0];
    }];
}, {
    readonly mimeType: "image/tiff";
    readonly chunks: readonly [{
        readonly offset: 0;
        readonly bytes: readonly [77, 77, 0, 42];
    }];
}, {
    readonly mimeType: "image/tiff";
    readonly chunks: readonly [{
        readonly offset: 0;
        readonly bytes: readonly [73, 73, 43, 0];
    }];
}, {
    readonly mimeType: "image/tiff";
    readonly chunks: readonly [{
        readonly offset: 0;
        readonly bytes: readonly [77, 77, 0, 43];
    }];
}];
export type RasterMimeType = (typeof RASTER_SIGNATURES)[number]["mimeType"];
export declare const RASTER_MIME_TYPES: ReadonlySet<string>;
export declare const detectRasterMimeType: (data: ArrayBuffer) => RasterMimeType | undefined;
export {};
