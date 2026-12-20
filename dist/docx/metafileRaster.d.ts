/**
 * Extract a browser-renderable raster (PNG/JPEG) embedded inside an
 * EMF/WMF metafile.
 *
 * Word frequently stores header logos / OLE preview pictures as EMF — a
 * Windows GDI metafile browsers cannot decode. In practice such an EMF almost
 * always carries the actual artwork as a single embedded PNG or JPEG (an
 * `EmfPlusObject` bitmap record, or a `StretchDIBits` payload). Rather than
 * implement a GDI renderer, this scans the byte stream for a raster signature,
 * brackets it to its container's end marker, and returns the slice. The caller
 * uses it as the media entry's `dataUrl` so `<img>` just works; the original
 * EMF bytes stay on `MediaFile.data` for round-trip.
 *
 * When no embedded raster is found this returns `null`; callers fall back to a
 * sized placeholder and/or the host-supplied `mediaResolver` hook.
 */
export type ExtractedRaster = {
    bytes: Uint8Array;
    mimeType: "image/png" | "image/jpeg";
};
/**
 * Scan a metafile (EMF or WMF) for an embedded browser-renderable raster.
 * Returns the first PNG, else first JPEG found; `null` when none is present.
 */
export declare function extractMetafileRaster(data: ArrayBuffer | Uint8Array): ExtractedRaster | null;
