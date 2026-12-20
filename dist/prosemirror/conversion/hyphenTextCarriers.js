// src/prosemirror/conversion/hyphenTextCarriers.ts
var HYPHEN_TEXT_CARRIERS = {
  softHyphen: "­",
  noBreakHyphen: "‑"
};
var HYPHEN_ELEMENT_MARK_NAME = "hyphenElement";
var isHyphenElementType = (key) => Object.hasOwn(HYPHEN_TEXT_CARRIERS, key);
var HYPHEN_ELEMENT_BY_CARRIER = new Map(Object.keys(HYPHEN_TEXT_CARRIERS).filter(isHyphenElementType).map((type) => [
  HYPHEN_TEXT_CARRIERS[type],
  type
]));
var hyphenElementRunContent = (text) => {
  const content = [];
  let pending = "";
  for (const char of text) {
    const type = HYPHEN_ELEMENT_BY_CARRIER.get(char);
    if (type === undefined) {
      pending += char;
      continue;
    }
    if (pending.length > 0) {
      content.push({ type: "text", text: pending });
      pending = "";
    }
    content.push({ type });
  }
  if (pending.length > 0) {
    content.push({ type: "text", text: pending });
  }
  return content;
};
export {
  HYPHEN_ELEMENT_MARK_NAME,
  HYPHEN_TEXT_CARRIERS,
  hyphenElementRunContent
};
