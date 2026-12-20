import type { Command } from "prosemirror-state";
/**
 * Move the caret, or with `extend` the selection's head, to the start
 * (`backward`) or end (`forward`) of the rendered line it is on.
 */
export declare const moveToLineBoundary: (direction: "backward" | "forward", extend: boolean) => Command;
