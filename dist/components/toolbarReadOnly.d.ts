import { type KeyboardEvent, type MouseEvent } from "react";
import { type ToolbarReadOnly } from "@stll/folio-core/managers/EditorModeManager";
/**
 * What an edit control does while read-only: it stays focusable and hoverable
 * (`aria-disabled`, never native `disabled`), describes `description`, and
 * calls `onEditAttempt` in place of its action.
 */
export type ReadOnlyGate = {
    description: string;
    onEditAttempt: () => void;
};
export declare const useReadOnlyGate: (readOnly: ToolbarReadOnly | null | undefined) => ReadOnlyGate | null;
/** Inert look shared by natively disabled and read-only gated controls. */
export declare const INERT_CONTROL_CLASS = "cursor-not-allowed text-[var(--doc-text-subtle)] opacity-[0.16] disabled:hover:bg-transparent disabled:hover:text-[var(--doc-text-subtle)] aria-disabled:hover:bg-transparent aria-disabled:hover:text-[var(--doc-text-subtle)]";
type GatedButtonProps = {
    "aria-disabled": true;
    disabledReason: string;
    onClick: (event: MouseEvent) => void;
    onKeyDown: (event: KeyboardEvent) => void;
};
/**
 * Attributes of an edit control while read-only. The reason is
 * `disabledReason`, never a `title`: an injected Button renders it as its
 * tooltip and accessible description; a native button renders a
 * `ControlReasonHint` inside itself. One press is one attempt: the second
 * click of a double-click is not reported again, and Enter or Space is
 * refused at keydown (so no click follows) once per press, however long it is
 * held.
 */
export declare const readOnlyButtonProps: (gate: ReadOnlyGate) => GatedButtonProps;
export {};
