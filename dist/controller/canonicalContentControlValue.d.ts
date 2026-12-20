/**
 * A typed control's value in a canonical session: the dropdown, combo box,
 * date and checkbox widgets set the control's properties (`w:lastValue`,
 * `w:fullDate`, `w14:checked`) and replace its shown content in one journal
 * entry, so one undo takes both back and suggesting mode tracks the content.
 * The headless content-control rules decide the new value: a lock, a type
 * mismatch or a data binding refuses, and the refusal names its ground.
 */
import { Result } from "better-result";
import type { EditorState } from "prosemirror-state";
import { type CanonicalCommit, type CanonicalSession, CanonicalSessionError } from "../canonical/canonicalSession.js";
import { type SetContentControlValueInput } from "../content-controls/index.js";
export declare const prepareContentControlValue: (session: CanonicalSession, state: EditorState, command: {
    at: number;
    input: SetContentControlValueInput;
}) => Result<CanonicalCommit, CanonicalSessionError>;
