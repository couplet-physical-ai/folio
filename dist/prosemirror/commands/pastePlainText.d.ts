/**
 * Paste without formatting
 *
 * Inserts clipboard text as unformatted paragraphs, dropping every source mark
 * (bold, colour, font, links) so the pasted text takes on the destination
 * paragraph's own style. This is the "paste without formatting" escape hatch,
 * distinct from the default rich paste that preserves source formatting.
 */
import { Slice } from "prosemirror-model";
import type { Schema } from "prosemirror-model";
import type { Command } from "prosemirror-state";
import type { EditorView } from "prosemirror-view";
/**
 * Dispatched on the editor view DOM when the clipboard read behind a
 * "paste without formatting" keystroke fails (e.g. clipboard-read permission
 * denied). The command owns no UI, so the host shell listens for this bubbling
 * event and decides how to surface it (toast, telemetry, or no-op) rather than
 * the keystroke silently doing nothing.
 */
export declare const CLIPBOARD_READ_ERROR_EVENT = "folio:clipboard-read-error";
/**
 * Build a mark-free slice from plain text, one paragraph per run of newlines.
 *
 * Pure and DOM-free so it is unit-testable and reusable from both the keymap
 * command and the context menu. The slice is opened at both ends
 * ({@link Slice.maxOpen}) so its first and last paragraphs merge into the
 * surrounding block on {@link Transaction.replaceSelection}, matching how the
 * editor's default text paste flows into the current line.
 */
export declare function buildPlainTextSlice(text: string, schema: Schema): Slice;
/**
 * Put plain text in place of the selection: through the session that owns the
 * view, or as a suggestion when suggesting, as a paste from the keyboard is.
 */
export declare const pastePlainTextSlice: (view: EditorView, slice: Slice) => void;
/**
 * Read the clipboard and insert it as unformatted text at the current selection.
 *
 * Dry-runnable per the ProseMirror command convention: applicability does not
 * depend on the (asynchronously read) clipboard contents, so the command is
 * "available" whenever the runtime exposes a clipboard reader. A probe with no
 * `dispatch` (menus/toolbars) returns `true` without touching the clipboard or
 * the document. Only when `dispatch` is provided does it read the clipboard and
 * insert; it then returns `true` (claiming the key) so the browser's own
 * "paste without formatting" shortcut does not also fire. A failed read (denied
 * permission, unsupported) is surfaced to the host via a
 * {@link CLIPBOARD_READ_ERROR_EVENT} on the view DOM so the keystroke is never a
 * silent no-op.
 */
export declare const pasteWithoutFormatting: Command;
