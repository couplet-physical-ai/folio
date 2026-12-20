/**
 * FormattingBar — clean, minimal toolbar for legal document editing.
 *
 * Controls (left to right):
 * Undo Redo | Style ▾ | [host priorityExtra] | B I U [Format Painter] | Insert |
 * Font A▾ size Color | Alignment ¶ | Lists ◁ ▷ | ⋯ More (when collapsed) |
 * [host extras: ruler, zoom, ...]
 *
 * The font/color/alignment/list group collapses behind a "⋯ More" popover
 * whenever the bar is too narrow to show it inline (measured live, not a
 * fixed breakpoint); everything not shown here is still reachable via
 * keyboard shortcuts or host app chrome.
 */
import React from "react";
import type { CSSProperties, ReactNode } from "react";
import type { ToolbarProps } from "./toolbarPrimitives.js";
export type FormattingBarProps = {
    children?: ReactNode;
    /** Host controls that should stay in the primary row before text formatting */
    priorityExtra?: ReactNode;
    /** Side-panel toggles (outline, comments), pinned at the end so they never overflow. */
    panelToggles?: ReactNode;
    /** Extra controls rendered inline in the center column (after formatting buttons) */
    inlineExtra?: ReactNode;
    /** Display label for the style picker when the backing document is hydrating. */
    stylePickerLabel?: string | undefined;
    /** Computed preview style for the hydrating style picker label. */
    stylePickerLabelStyle?: CSSProperties | undefined;
    inline?: boolean;
} & ToolbarProps;
export declare function FormattingBar(props: FormattingBarProps): React.JSX.Element;
