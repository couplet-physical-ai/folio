import { type Command, type EditorState } from "prosemirror-state";
import type { Extension } from "../types.js";
export declare const toggleBulletList: Command;
export declare const toggleNumberedList: Command;
export declare function isInList(state: EditorState): boolean;
export declare function getListInfo(state: EditorState): {
    numId: number;
    ilvl: number;
} | null;
export declare const ListExtension: (options?: Partial<Record<string, unknown>> | undefined) => Extension;
