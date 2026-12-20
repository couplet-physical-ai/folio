// src/docx/server/templatePlan/linkStyle.ts
import {
  elementChildren,
  escapeXmlAttribute,
  readRawPart,
  wAttr,
  wChild,
  wName
} from "./xml.js";
var LOOK = ["color", "u"];
var LOOK_ATTRIBUTES = {
  color: ["val", "themeColor", "themeTint", "themeShade"],
  u: ["val", "color", "themeColor", "themeTint", "themeShade"]
};
var styleNamedIn = ({ styles }, name) => [...styles.values()].find((style) => style.type === "character" && style.name?.toLowerCase() === name)?.styleId ?? null;
var rawStyle = (document, styleId) => {
  if (document.stylesPath === null || document.stylesXml === null) {
    return null;
  }
  const root = readRawPart(document.stylesPath, document.stylesXml)?.root;
  return elementChildren(root).find((child) => wName(child) === "style" && wAttr(child, "type") === "character" && wAttr(child, "styleId") === styleId) ?? null;
};
var freeId = ({ styles }) => {
  let id = "Hyperlink";
  for (let suffix = 1;styles.has(id); suffix += 1) {
    id = `Hyperlink${String(suffix)}`;
  }
  return id;
};
var linkStyleFor = (template, source) => {
  const own = styleNamedIn(template, "hyperlink");
  if (own !== null) {
    return { styleId: own, definition: null };
  }
  const sourceId = styleNamedIn(source, "hyperlink");
  const properties = wChild(sourceId === null ? null : rawStyle(source, sourceId), "rPr");
  const look = LOOK.flatMap((name) => {
    const element = wChild(properties, name);
    if (element === null) {
      return [];
    }
    const attributes = LOOK_ATTRIBUTES[name].flatMap((attribute) => {
      const value = wAttr(element, attribute);
      return value === null ? [] : [[attribute, value]];
    });
    return attributes.length === 0 ? [] : [{ name, attributes }];
  });
  if (look.length === 0) {
    return { styleId: null, definition: null };
  }
  const styleId = freeId(template);
  return {
    styleId,
    definition: (w) => {
      const runProperties = look.map(({ name, attributes }) => `<${w}:${name}${attributes.map(([attribute, value]) => ` ${w}:${attribute}="${escapeXmlAttribute(value)}"`).join("")}/>`).join("");
      return `<${w}:style ${w}:type="character" ${w}:styleId="${escapeXmlAttribute(styleId)}"><${w}:name ${w}:val="Hyperlink"/><${w}:uiPriority ${w}:val="99"/><${w}:unhideWhenUsed/><${w}:rPr>${runProperties}</${w}:rPr></${w}:style>`;
    }
  };
};
export {
  linkStyleFor
};
