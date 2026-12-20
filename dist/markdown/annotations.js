// src/markdown/annotations.ts
function escapeAttr(value) {
  return value.replace(/&/gu, "&amp;").replace(/</gu, "&lt;").replace(/>/gu, "&gt;").replace(/"/gu, "&quot;");
}
function attrString(info) {
  const parts = [];
  if (info.author) {
    parts.push(`author="${escapeAttr(info.author)}"`);
  }
  if (info.date) {
    parts.push(`date="${escapeAttr(info.date)}"`);
  }
  if (typeof info.id === "number") {
    parts.push(`id="${info.id}"`);
  }
  return parts.length ? ` ${parts.join(" ")}` : "";
}
function wrap(ctx, inner, htmlTag, pandocClass, info, extraHtmlAttrs, mode, keepWhenStripped) {
  if (ctx.opts.annotations === "strip") {
    return keepWhenStripped ? inner : "";
  }
  if (ctx.opts.annotations === "pandoc") {
    const author = info.author ? ` author="${escapeAttr(info.author)}"` : "";
    const id = mode === "comment" && typeof info.id === "number" ? ` id="${info.id}"` : "";
    return `[${inner}]{.${pandocClass}${id}${author}}`;
  }
  return `<${htmlTag}${attrString(info)}${extraHtmlAttrs}>${inner}</${htmlTag}>`;
}
function wrapInsertion(ctx, info, inner) {
  return wrap(ctx, inner, "ins", "ins", info, "", "tracked", true);
}
function wrapDeletion(ctx, info, inner) {
  return wrap(ctx, inner, "del", "del", info, "", "tracked", false);
}
function wrapMoveFrom(ctx, info, inner) {
  return wrap(ctx, inner, "del", "move-from", info, ' data-move="from"', "tracked", false);
}
function wrapMoveTo(ctx, info, inner) {
  return wrap(ctx, inner, "ins", "move-to", info, ' data-move="to"', "tracked", true);
}
function wrapComment(ctx, meta, inner) {
  return wrap(ctx, inner, "comment", "comment", meta, "", "comment", true);
}
export {
  wrapComment,
  wrapDeletion,
  wrapInsertion,
  wrapMoveFrom,
  wrapMoveTo
};
