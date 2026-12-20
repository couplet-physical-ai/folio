import { PluginKey } from "prosemirror-state";
import type { EditorState, Plugin } from "prosemirror-state";
export type PluginKeyOwner<State> = Readonly<{
    key: string;
    createKey: () => PluginKey<State>;
    owns: (plugin: Plugin<State>) => boolean;
    get: (state: EditorState) => Plugin<State> | undefined;
    getState: (state: EditorState) => State | undefined;
}>;
/** An immutable plugin family descriptor; each plugin owns its actual key. */
export declare const createPluginKeyOwner: <State = unknown>(name: string) => PluginKeyOwner<State>;
