import type { HiddenEditorTransactionUpdate } from "./hiddenEditorManager.js";
export declare const clearCommittedLine: (pages: HTMLElement | null) => void;
export declare const paintCommittedLine: (pages: HTMLElement | null, { transactions, newState }: HiddenEditorTransactionUpdate, paintCaret?: (node: Text, offset: number) => boolean) => (() => void) | undefined;
