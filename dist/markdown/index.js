// src/markdown/index.ts
import {
  OP_STORIES,
  resolvedDocumentView
} from "@stll/docx-core/ops";
import { withoutExhaustedComments } from "../docx/commentRangeIntegrity.js";
import { fromMarkdown } from "./fromMarkdown.js";
import { newContext, pushWarning } from "./internals.js";
import { renderBlocks } from "./renderBlock.js";
import { appendTrailers } from "./trailers.js";
function toMarkdown(doc, opts) {
  return renderDocument(doc, opts).markdown;
}
function toMarkdownResult(doc, opts) {
  return renderDocument(doc, opts);
}
var storyName = (story) => {
  if (story === OP_STORIES.MAIN)
    return "the body";
  switch (story.kind) {
    case "header":
    case "footer":
      return `${story.kind} ${story.rId}`;
    case "footnote":
    case "endnote":
      return `${story.kind} ${story.id}`;
    default: {
      const unreachable = story;
      return unreachable;
    }
  }
};
function renderDocument(doc, opts = {}) {
  doc = withoutExhaustedComments(doc);
  const ctx = newContext(opts, doc.package.styles, doc.package.numbering);
  if (ctx.opts.trackedChanges === "clean") {
    const view = resolvedDocumentView(doc, "accept");
    for (const story of view.unresolved)
      pushWarning(ctx, `The tracked structural changes of ${storyName(story)} could not be resolved.`);
    doc = view.document;
  }
  const body = renderBlocks(ctx, doc.package, doc.package.document.content);
  const markdown = appendTrailers(ctx, doc, body);
  if (doc.warnings) {
    ctx.warnings.unshift(...doc.warnings);
  }
  if (!markdown.trim()) {
    ctx.warnings.push("document has no content");
  }
  return { markdown, images: ctx.images, warnings: ctx.warnings };
}
export {
  fromMarkdown,
  toMarkdown,
  toMarkdownResult
};
