// src/internal/clipboardTransformPlugin.ts
import { Plugin } from "prosemirror-state";
var clipboardTransformPlugin = ({
  transformPastedHTML,
  transformPasted,
  transformCopied,
  clipboardTextSerializer
}) => {
  if (transformPastedHTML === undefined && transformPasted === undefined && transformCopied === undefined && clipboardTextSerializer === undefined)
    return [];
  return [
    new Plugin({
      props: {
        ...transformPastedHTML === undefined ? {} : { transformPastedHTML },
        ...transformPasted === undefined ? {} : { transformPasted },
        ...transformCopied === undefined ? {} : { transformCopied },
        ...clipboardTextSerializer === undefined ? {} : { clipboardTextSerializer }
      }
    })
  ];
};
export {
  clipboardTransformPlugin
};
