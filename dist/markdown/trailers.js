// src/markdown/trailers.ts
import { panic } from "better-result";
import { escapeLinkUrl } from "./escape.js";
import { renderBlocks } from "./renderBlock.js";
function appendTrailers(ctx, doc, body) {
  const sections = body.trim() ? [body] : [];
  if (ctx.footnoteRefs.length > 0) {
    const refs = ctx.footnoteRefs.map(({ refId, marker, kind }) => {
      const note = kind === "endnote" ? doc.package.endnotes?.find((n) => n.id === refId) : doc.package.footnotes?.find((f) => f.id === refId);
      return `${marker}: ${note ? noteText(ctx, doc, note) : ""}`;
    });
    sections.push(refs.join(`
`));
  }
  if (ctx.opts.hyperlinks === "reference" && ctx.hyperlinkRefs.length > 0) {
    sections.push(ctx.hyperlinkRefs.map(({ href, refNumber }) => `[${refNumber}]: ${escapeLinkUrl(href)}`).join(`
`));
  }
  if (ctx.opts.comments === "sidecar" && ctx.commentRefs.length > 0) {
    const lines = ["## Comments"];
    for (const { commentId, markerNumber } of ctx.commentRefs) {
      const c = doc.package.document.comments?.find((cm) => cm.id === commentId);
      const author = c?.author ? `${c.author}: ` : "";
      const text = c ? commentText(c) : "";
      lines.push(`[^c${markerNumber}]: ${author}${text}`);
    }
    sections.push(lines.join(`
`));
  }
  return sections.join(`

`);
}
function noteText(ctx, doc, note) {
  return renderBlocks(ctx, doc.package, note.content).replace(/\n+/gu, " ").trim();
}
function commentText(comment) {
  return comment.content.map((p) => inlineText(p.content)).join(" ").trim();
}
function runText(run) {
  return run.content.map((x) => x.type === "text" ? x.text : "").join("");
}
function inlineText(content) {
  let out = "";
  for (const item of content) {
    switch (item.type) {
      case "run":
        out += runText(item);
        break;
      case "hyperlink":
        for (const child of item.children) {
          if (child.type === "run")
            out += runText(child);
          else if (child.type === "complexField")
            out += inlineText(child.fieldResult);
        }
        break;
      case "complexField":
        out += inlineText(item.fieldResult);
        break;
      case "simpleField":
      case "insertion":
      case "deletion":
      case "moveFrom":
      case "moveTo":
      case "inlineSdt":
      case "inlineWrapper":
        out += inlineText(item.content);
        break;
      case "mathEquation":
        out += item.plainText ?? "";
        break;
      case "preservedInline":
        out += item.text;
        break;
      case "bookmarkStart":
      case "bookmarkEnd":
      case "commentRangeStart":
      case "commentRangeEnd":
      case "commentReference":
      case "moveFromRangeStart":
      case "moveFromRangeEnd":
      case "moveToRangeStart":
      case "moveToRangeEnd":
        break;
      default: {
        const unsupported = item;
        panic(`Unsupported paragraph content in trailer text: ${JSON.stringify(unsupported)}`);
      }
    }
  }
  return out;
}
export {
  appendTrailers
};
