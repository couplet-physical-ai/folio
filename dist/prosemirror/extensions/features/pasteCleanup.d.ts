/**
 * Office / web paste cleanup
 *
 * Content pasted from word processors and web pages arrives wrapped in a large
 * amount of producer-specific cruft: conditional comments, XML processing
 * instructions, namespaced markup (`<o:p>`, `<w:sdt>`, smart tags), `mso-*`
 * style declarations, and empty spans. None of it maps to the editor schema,
 * and some of it confuses the browser HTML parser that ProseMirror's clipboard
 * pipeline relies on. Producer class names (`MsoNormal`, ...) are deliberately
 * kept so the downstream style inliner can match `<style>` rules against them.
 *
 * `cleanPastedHtml` normalizes the raw clipboard HTML string into something the
 * schema's `parseDOM` rules can read cleanly. It is a pure string transform so
 * it runs in the editor and in tests without a DOM, and it is deliberately
 * conservative: it strips producer metadata but never rewrites visible text
 * (curly quotes, non-Latin scripts, and whitespace between words are left
 * untouched, since this editor targets an international, typography-sensitive
 * audience).
 */
import { type Node as PMNode, Slice } from "prosemirror-model";
/**
 * Strip Office/web producer cruft from a raw clipboard HTML string.
 *
 * Best-effort and non-throwing: any unexpected failure returns empty markup so
 * reconstruction capabilities and other untrusted attributes fail closed.
 * `<style>` blocks are intentionally left in place for the downstream style
 * inliner, which resolves class-based CSS before the schema parser runs.
 */
type CleanPastedHtmlOptions = {
    internalClipboardToken?: string;
};
export declare function cleanPastedHtml(html: string, options?: CleanPastedHtmlOptions): string;
/** Remove incomplete or duplicate bookmark pairs at copied slice edges. */
export declare function removeUnpairedBookmarkBoundaries(slice: Slice): Slice;
/**
 * Remove incomplete, duplicate, or reversed tracked-move pairs at copied slice
 * edges, and those of a range that stands where the slice goes: a copy of
 * moved text is inserted text, no part of the move.
 */
export declare function removeUnpairedMoveRangeBoundaries(slice: Slice, destination?: {
    doc: PMNode;
    replaced: {
        from: number;
        to: number;
    };
}): Slice;
export {};
