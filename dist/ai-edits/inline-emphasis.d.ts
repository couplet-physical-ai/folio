/**
 * Turn the bold / bold-italic markdown the chat model sometimes emits inside
 * inserted or replaced block text ("**Date:**", "***Term***") into structured
 * runs the editor renders as real Word formatting.
 *
 * The active-docx-edit tool gives the model no inline run-formatting channel —
 * only paragraph-level `styleId`. When the model wants a bold label or party
 * name mid-sentence it improvises with markdown, and because DOCX has no notion
 * of markdown those markers otherwise reach the document as literal asterisks.
 *
 * Deliberately conservative: only paired `**bold**` and `***bold italic***`
 * asterisk markers with non-space inner content count as emphasis. Underscores
 * are always literal — `__Borrower__` / snake_case placeholders are common in
 * legal templates, and a lone `*` is far more likely a multiplication sign than
 * a delimiter. Nesting is not interpreted; inner content is taken verbatim.
 * Backslashes are ordinary characters (no markdown escapes), so Windows paths
 * and regex survive intact.
 */
export type InlineEmphasisRun = {
    text: string;
    bold: boolean;
    italic: boolean;
};
export declare const parseInlineEmphasisRuns: (input: string) => InlineEmphasisRun[];
/** True when `input` contains at least one bold / italic span worth promoting
 *  to real marks; lets callers skip the run rebuild for plain text. */
export declare const hasInlineEmphasis: (input: string) => boolean;
/**
 * Drop emphasis markers without reconstructing formatting. Used on the
 * tracked-changes replace path, where the word-diff redline cannot carry inline
 * marks; stripping at least keeps literal `**` out of the document. Returns the
 * input verbatim when no real span is present, so plain prose (and stray
 * single `*` / escaped `\*`) is never reshaped.
 */
export declare const stripInlineEmphasisMarkers: (input: string) => string;
