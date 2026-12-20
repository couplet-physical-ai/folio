/**
 * `wp:cNvGraphicFramePr > a:graphicFrameLocks` — the manipulation locks an
 * author set on a drawing's graphic frame (ECMA-376 §20.1.2.2.19).
 *
 * Parsing and serialization live together so the attribute set cannot drift:
 * a lock added to {@link ImageFrameLocks} fails the total map below until both
 * directions carry it.
 */
import type { ImageFrameLocks, RecordField } from "../types/document.js";
import type { XmlElement } from "./xmlParser.js";
/** Every modeled lock, in schema order: the total map above keeps it exhaustive. */
export declare const GRAPHIC_FRAME_LOCK_KEYS: readonly RecordField<ImageFrameLocks>[];
/**
 * Read the locks off a `wp:inline` or `wp:anchor` element.
 *
 * Returns undefined when the element is absent or carries no recognized
 * attribute: an authored `<a:graphicFrameLocks/>` with nothing on it means the
 * same as no element at all, so both stay "spec defaults" on the model.
 */
export declare const parseGraphicFrameLocks: (parent: XmlElement) => ImageFrameLocks | undefined;
/**
 * The locks folio gives a picture it creates itself, at the insert that creates
 * it: Word writes `noChangeAspect="1"` on a picture inserted through its own
 * UI, and an inserted picture should behave the same in both.
 *
 * It lives here because it is a fact about this element, and it is applied at
 * construction rather than at serialization, where "the author wrote no frame"
 * and "folio made this picture" are the same `undefined`.
 */
export declare const FOLIO_INSERTED_PICTURE_FRAME_LOCKS: ImageFrameLocks;
/**
 * Emit `wp:cNvGraphicFramePr` for regenerated DrawingML, or nothing.
 *
 * Absent locks are the author's silence, and silence is written back as
 * silence: a frame the source never carried is not invented on the rebuild
 * path, where it would appear on every edited document and on none of the
 * replayed ones.
 */
export declare const serializeGraphicFrameLocks: (locks: ImageFrameLocks | undefined) => string;
