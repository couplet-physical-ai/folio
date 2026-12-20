/**
 * Find and replace writes through the editor that shows the document.
 *
 * Every adapter replaces matches with one editor command run on the body
 * view's command owner: a canonical session turns it into text replacement
 * intents in its own journal (tracked when the session suggests, one history
 * step), and the default session applies the command's transaction, which its
 * suggestion plugin tracks the same way as typing.
 */
import type { EditorView } from "prosemirror-view";
import { type FindMatch, type ReplaceAllSummary } from "../utils/findReplace.js";
/**
 * Replace `matches` with `text` through the body view's command owner. Only
 * matches replacement policy allows are written; a match that already reads
 * `text` counts as replaced without an edit. Nothing is replaced when the
 * owner refuses the edit.
 */
export declare const replaceFindMatches: (view: EditorView, matches: readonly FindMatch[], text: string) => ReplaceAllSummary;
/** Replace one match; true when the match reads `text` afterwards. */
export declare const replaceFindMatch: (view: EditorView, match: FindMatch, text: string) => boolean;
