// src/prosemirror/outlineLevelAttr.ts
import { panic } from "better-result";
import { headingOutlineLevel } from "@stll/docx-core/model";
var outlineLevelFromAttrValue = (value) => {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }
  const kind = Reflect.get(value, "kind");
  if (kind === "bodyText") {
    return Reflect.has(value, "level") ? null : { kind: "bodyText" };
  }
  if (kind !== "heading") {
    return null;
  }
  const level = Reflect.get(value, "level");
  return typeof level === "number" ? headingOutlineLevel(level) ?? null : null;
};
var readOutlineLevelAttr = (value) => {
  if (value === undefined || value === null) {
    return null;
  }
  const outlineLevel = outlineLevelFromAttrValue(value);
  if (outlineLevel === null) {
    panic(`Invalid paragraph outlineLevel attr: ${JSON.stringify(value)}`);
  }
  return outlineLevel;
};
export {
  outlineLevelFromAttrValue,
  readOutlineLevelAttr
};
