/**
 * Keep painted image sources local to bytes the host already owns.
 *
 * Document media and pasted files enter the editor as `data:image/*` or
 * `blob:` URLs. Network and executable schemes are rejected so opening or
 * pasting an untrusted document cannot trigger an external request or run a
 * script scheme through `<img src>`.
 */
export declare function sanitizeImageSrc(src: string | null | undefined): string | undefined;
/** What a browser paints for a source: the placeholder for a format it cannot draw. */
export declare const paintedImageSrc: (safeSrc: string) => string;
/**
 * Assign a sanitized source to a painted `<img>` element, or the placeholder of
 * a format no browser draws. False when the source is rejected, where
 * the `src` attribute is left unset: assigning `""` makes some browsers resolve
 * it against the page URL and fire a spurious request for the current page.
 *
 * Structural parameter type so painter unit tests (which fake the DOM) can
 * exercise it without an `HTMLImageElement`.
 */
export declare function applySanitizedImageSrc(imgEl: Pick<HTMLImageElement, "src">, src: string | null | undefined): boolean;
