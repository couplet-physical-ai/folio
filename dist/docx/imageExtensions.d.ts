/**
 * The package part extension for each image type a picture can carry.
 *
 * A new media part is named from its image type. The name has to be an
 * extension `[Content_Types].xml` can register and the loader maps back to the
 * same type, so it is looked up here rather than cut out of the MIME type:
 * `image/x-wmf` is a `.wmf` part, and `image/svg+xml` an `.svg` one.
 */
declare const IMAGE_EXTENSIONS: {
    readonly "image/png": "png";
    readonly "image/jpeg": "jpeg";
    readonly "image/gif": "gif";
    readonly "image/bmp": "bmp";
    readonly "image/tiff": "tiff";
    readonly "image/webp": "webp";
    readonly "image/svg+xml": "svg";
    readonly "image/x-wmf": "wmf";
    readonly "image/wmf": "wmf";
    readonly "image/x-emf": "emf";
    readonly "image/emf": "emf";
};
export type ImageMimeType = keyof typeof IMAGE_EXTENSIONS;
export declare const IMAGE_MIME_TYPES: readonly ImageMimeType[];
/** The extension a part of this image type is named with; none for a type no picture part can hold. */
export declare const imageExtensionOf: (mimeType: string) => string | undefined;
export {};
