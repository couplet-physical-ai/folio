// src/render-dom/commentAnchorAttributes.ts
var PRIMARY_ATTRIBUTE = "data-comment-id";
var MEMBERSHIP_ATTRIBUTE = "data-comment-ids";
var COMMENT_ANCHOR_SELECTOR = `[${PRIMARY_ATTRIBUTE}]`;
var writeCommentAnchorIds = (element, commentIds) => {
  const primary = commentIds.at(0);
  if (primary === undefined) {
    return;
  }
  element.dataset["commentId"] = String(primary);
  if (commentIds.length > 1) {
    element.dataset["commentIds"] = commentIds.join(" ");
  }
};
var commentAnchorIds = (element) => {
  const membership = element.dataset["commentIds"];
  if (membership !== undefined && membership.length > 0) {
    return membership.split(" ");
  }
  const primary = element.dataset["commentId"];
  return primary === undefined || primary.length === 0 ? [] : [primary];
};
var commentAnchorSelector = (id, scope = "") => {
  const value = CSS.escape(String(id));
  return `${scope}[${PRIMARY_ATTRIBUTE}="${value}"], ${scope}[${MEMBERSHIP_ATTRIBUTE}~="${value}"]`;
};
var indexCommentAnchors = (container) => {
  const anchors = new Map;
  for (const element of container.querySelectorAll(COMMENT_ANCHOR_SELECTOR)) {
    for (const id of commentAnchorIds(element)) {
      if (!anchors.has(id)) {
        anchors.set(id, element);
      }
    }
  }
  return anchors;
};
export {
  COMMENT_ANCHOR_SELECTOR,
  commentAnchorIds,
  commentAnchorSelector,
  indexCommentAnchors,
  writeCommentAnchorIds
};
