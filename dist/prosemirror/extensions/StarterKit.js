// src/prosemirror/extensions/StarterKit.ts
import { Plugin } from "prosemirror-state";
import { clipboardTransformPlugin } from "../../internal/clipboardTransformPlugin.js";
import {
  createStarterKitExtensions
} from "../../internal/starterKitExtensions.js";
var starterKitClipboardPlugins = (props) => {
  const plugins = clipboardTransformPlugin(props);
  const { handlePaste, handleDOMEvents } = props;
  const paste = handleDOMEvents?.paste;
  if (handlePaste !== undefined || paste !== undefined)
    plugins.push(new Plugin({
      props: {
        ...handlePaste === undefined ? {} : { handlePaste },
        ...paste === undefined ? {} : { handleDOMEvents: { paste } }
      }
    }));
  return plugins;
};
function createStarterKit(options = {}) {
  const extensions = createStarterKitExtensions(options);
  for (const extension of extensions) {
    const { onSchemaReady } = extension;
    extension.onSchemaReady = (ctx) => {
      const { plugins, ...runtime } = onSchemaReady(ctx);
      if (plugins === undefined)
        return runtime;
      if (extension.config.name === "selectionTracker" && options.onSelectionChange)
        return { ...runtime, plugins };
      return {
        ...runtime,
        plugins: plugins.flatMap(({ props }) => starterKitClipboardPlugins(props))
      };
    };
  }
  return extensions;
}
export {
  createStarterKit
};
