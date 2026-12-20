// src/prosemirror/extensions/marks/CommentExtension.ts
import { expectCommentMarkAttrs } from "../../attrs/index.js";
import { createMarkExtension } from "../create.js";
var CommentExtension = createMarkExtension({
  name: "comment",
  schemaMarkName: "comment",
  markSpec: {
    excludes: "",
    attrs: {
      commentId: { default: 0 },
      point: { default: false },
      suggestionId: { default: null }
    },
    inclusive: false,
    parseDOM: [
      {
        tag: "span.docx-comment",
        getAttrs(dom) {
          return {
            commentId: Number.parseInt(dom.dataset["commentId"] ?? "0", 10)
          };
        }
      }
    ],
    toDOM(mark) {
      const { commentId } = expectCommentMarkAttrs(mark);
      return [
        "span",
        {
          class: "docx-comment",
          "data-comment-id": String(commentId)
        },
        0
      ];
    }
  }
});
export {
  CommentExtension
};
