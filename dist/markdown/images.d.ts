/**
 * Image handling: virtual-path generation and ImageRef construction from
 * MediaFile entries. Ported from eigenpal/docx-editor PR #595.
 *
 * Default virtual path: `./images/{paraId}-img{n}.{ext}` when paraId is known,
 * otherwise `./images/img{n}.{ext}`. Callers can override via `opts.imagePath`.
 *
 * A media file referenced multiple times by the same document is registered
 * once: the first `registerImage` call computes base64 and stores the
 * `ImageRef`; subsequent calls return the same ref.
 */
import type { Image, MediaFile } from "../types/document.js";
import type { ImageRef, RenderContext } from "./types.js";
/**
 * Build an `ImageRef` from a `MediaFile` and store it in the context's image
 * map. If the same `media.path` has already been registered for this render,
 * the existing ref is returned without re-encoding base64 or assigning a new
 * virtual path.
 */
export declare function registerImage(ctx: RenderContext, media: MediaFile, image: Image | undefined, paraId: string | undefined): ImageRef;
