/**
 * Markdown escaping. Only characters that would change the parsed structure
 * get escaped. Context-sensitive: pipes only matter inside table cells.
 *
 * Ported from eigenpal/docx-editor PR #595 (`@eigenpal/docx-editor-core/markdown`).
 */
/**
 * Escape only characters that would change markdown structure mid-text:
 *   - backslash, backtick, asterisk, brackets, tilde (always)
 *   - underscore: unless between two letters or digits (emphasis trigger)
 *   - angle brackets: only when they look like a tag/autolink
 *
 * Characters like `.` `-` `+` `#` `(` `)` `!` are only meaningful at line
 * starts or in specific adjacency; we let the block-level renderer decide
 * when to escape those.
 */
export declare function escapeInline(text: string): string;
/**
 * Cells use `|` as the column separator. The input is already markdown (each
 * cell is a rendered paragraph that ran through {@link escapeInline}), so a
 * backslash escape would interact with existing escape sequences — encode the
 * pipe as the HTML entity instead, which GFM renders as a literal `|` without
 * treating it as a delimiter. Newlines become `<br>` to keep the row on one
 * line.
 */
export declare function escapeTableCell(text: string): string;
/**
 * CommonMark can read leading blanks as indentation inside a preceding list
 * or as a code block. It also reads blanks before a line ending as part of a
 * hard break. Encode text blanks at a paragraph's start or next to an inline
 * break so they round-trip without changing the block structure.
 */
export declare const protectBreakBlanks: (text: string) => string;
/** Single-line Markdown blocks express inline breaks without their two-space syntax. */
export declare const inlineBreaksToHtml: (text: string) => string;
export declare function escapeLinkUrl(url: string): string;
/**
 * Alt text inside `![alt](url)`. Raw (un-escaped) text, so escape the backslash
 * first, then the brackets that would confuse the link parser, and collapse
 * newlines so the alt stays single-line.
 */
export declare function escapeAltText(text: string): string;
/**
 * A plain paragraph whose visible text begins with markdown block syntax (e.g.
 * `# Not a heading`, `- value`, `1. value`, `> quote`) would be reclassified as
 * a heading/list/blockquote on re-parse, even though Word carries no matching
 * style/list metadata. Escape the leading marker so literal text round-trips.
 */
export declare function escapeLeadingBlockMarker(text: string): string;
/**
 * Text that is not Markdown (a `text/plain` alternative-format chunk) as a
 * Markdown block that reads back as the same literal text.
 */
export declare const escapePlainTextBlock: (text: string) => string;
