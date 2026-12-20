/**
 * Class names the painters give rendered images, so hosts can hit-test them
 * without hard-coding selectors. The `folio-image-classes` lint keeps every
 * other module reading them from here; this module imports nothing, so the
 * lint can load it.
 */
export declare const LAYOUT_IMAGE_CLASSES: {
    readonly runImage: "layout-run-image";
    readonly blockImage: "layout-block-image";
    readonly pageFloatingImage: "layout-page-floating-image";
    readonly cellFloatingImage: "layout-cell-floating-image";
};
/**
 * CSS class names for image elements
 */
export declare const IMAGE_CLASS_NAMES: {
    image: string;
    imageAnchored: string;
};
