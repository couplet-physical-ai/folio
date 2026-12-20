// src/prosemirror/paragraphDirection.ts
var directionIsRtl = (direction) => direction?.source === "auto" || direction?.source === "manual" && direction.value === "rtl";
var directionIsAutoManaged = (direction) => direction == null || direction.source === "auto";
var directionToBidi = (direction) => {
  if (direction == null) {
    return;
  }
  if (direction.source === "auto") {
    return true;
  }
  return direction.value === "rtl";
};
var directionToAuthoredBidi = (direction) => {
  if (direction == null || direction.source === "auto") {
    return;
  }
  return direction.value === "rtl";
};
var directionFromBidi = (bidi) => {
  if (bidi == null) {
    return null;
  }
  return { source: "manual", value: bidi ? "rtl" : "ltr" };
};
var isParagraphDirection = (value) => {
  if (typeof value !== "object" || value === null || !("source" in value)) {
    return false;
  }
  if (value.source === "auto") {
    return !("value" in value);
  }
  return value.source === "manual" && "value" in value && (value.value === "rtl" || value.value === "ltr");
};
export {
  directionFromBidi,
  directionIsAutoManaged,
  directionIsRtl,
  directionToAuthoredBidi,
  directionToBidi,
  isParagraphDirection
};
