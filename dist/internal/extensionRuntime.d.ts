import type { Schema } from "prosemirror-model";
import type { Plugin as PMPlugin } from "prosemirror-state";
import type { AnyExtension, ExtensionCommandMap } from "../prosemirror/extensions/types.js";
export declare const createExtensionRuntime: (extensions: readonly AnyExtension[], schema: Schema) => {
    plugins: PMPlugin<any>[];
    commandRegistry: ExtensionCommandMap;
};
