// src/docx/propertyElementAttributes.ts
var INDENTATION_ATTRIBUTES = {
  indentLeft: ["left", "start"],
  indentRight: ["right", "end"],
  indentFirstLine: ["firstLine", "hanging"],
  hangingIndent: "hanging"
};
var SPACING_ATTRIBUTES = {
  spaceBefore: "before",
  spaceAfter: "after",
  lineSpacing: "line",
  lineSpacingRule: "lineRule",
  beforeAutospacing: "beforeAutospacing",
  afterAutospacing: "afterAutospacing",
  spacingExplicit: []
};
var FRAME_ATTRIBUTES = {
  dropCap: "dropCap",
  lines: "lines",
  width: "w",
  height: "h",
  hSpace: "hSpace",
  vSpace: "vSpace",
  hAnchor: "hAnchor",
  vAnchor: "vAnchor",
  x: "x",
  y: "y",
  xAlign: "xAlign",
  yAlign: "yAlign",
  wrap: "wrap"
};
var TAB_STOP_ATTRIBUTES = {
  position: "pos",
  alignment: "val",
  leader: "leader"
};
var BORDER_ATTRIBUTES = {
  style: "val",
  color: ["color", "themeColor", "themeTint", "themeShade"],
  size: "sz",
  space: "space",
  shadow: "shadow",
  frame: "frame",
  artRelationshipId: "id",
  topLeftArtRelationshipId: "topLeft",
  topRightArtRelationshipId: "topRight",
  bottomLeftArtRelationshipId: "bottomLeft",
  bottomRightArtRelationshipId: "bottomRight"
};
var SHADING_ATTRIBUTES = {
  color: ["color", "themeColor", "themeTint", "themeShade"],
  fill: ["fill", "themeFill", "themeFillTint", "themeFillShade"],
  pattern: "val"
};
var PROPERTY_ELEMENT_ATTRIBUTES = {
  CT_Ind: INDENTATION_ATTRIBUTES,
  CT_Spacing: SPACING_ATTRIBUTES,
  CT_FramePr: FRAME_ATTRIBUTES,
  CT_TabStop: TAB_STOP_ATTRIBUTES,
  CT_Border: BORDER_ATTRIBUTES,
  CT_Shd: SHADING_ATTRIBUTES
};
var modelledAttributeNames = (modelled) => {
  const names = [];
  for (const declared of Object.values(modelled)) {
    if (typeof declared === "string") {
      names.push(declared);
      continue;
    }
    names.push(...declared);
  }
  return names;
};
export {
  BORDER_ATTRIBUTES,
  FRAME_ATTRIBUTES,
  INDENTATION_ATTRIBUTES,
  PROPERTY_ELEMENT_ATTRIBUTES,
  SHADING_ATTRIBUTES,
  SPACING_ATTRIBUTES,
  TAB_STOP_ATTRIBUTES,
  modelledAttributeNames
};
