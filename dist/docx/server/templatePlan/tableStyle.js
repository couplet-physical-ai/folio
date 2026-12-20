// src/docx/server/templatePlan/tableStyle.ts
import { borderStyleFrom, statesNoBorder } from "@stll/docx-core/model";
import { parseShading } from "../../shadingParser.js";
import {
  elementChildren,
  escapeXmlAttribute,
  readRawPart,
  wAttr,
  wChild,
  wName
} from "./xml.js";
var BORDER_ATTRIBUTES = ["val", "sz", "space", "color"];
var SHADING_ATTRIBUTES = ["val", "color", "fill"];
var MARGIN_ATTRIBUTES = ["w", "type"];
var EMPHASIS = ["b", "bCs", "i", "iCs", "caps", "smallCaps"];
var emptyLook = () => ({
  tableBorders: new Map,
  cellMargins: new Map,
  tableShading: null,
  cellBorders: new Map,
  cellShading: null,
  emphasis: new Map,
  color: null,
  fills: false
});
var paintsFill = (shading) => {
  const fill = parseShading(shading)?.fill;
  return fill !== undefined && fill.auto !== true && fill.rgb !== undefined && fill.rgb.toUpperCase() !== "FFFFFF";
};
var attributesOf = (element, names) => names.flatMap((name) => {
  const value = wAttr(element, name);
  return value === null ? [] : [[name, value]];
});
var mergeSides = (into, element, names) => {
  for (const side of elementChildren(element)) {
    const name = wName(side);
    const attributes = attributesOf(side, names);
    if (name !== null && attributes.length > 0) {
      into.set(name, attributes);
    }
  }
};
var shadingOf = (element) => {
  const shading = wChild(element, "shd");
  if (shading === null) {
    return null;
  }
  const attributes = attributesOf(shading, SHADING_ATTRIBUTES);
  return attributes.length === 0 ? null : attributes;
};
var readLook = (look, container, { conditional }) => {
  const table = wChild(container, "tblPr");
  mergeSides(look.tableBorders, wChild(table, "tblBorders"), BORDER_ATTRIBUTES);
  mergeSides(look.cellMargins, wChild(table, "tblCellMar"), MARGIN_ATTRIBUTES);
  look.tableShading = shadingOf(table) ?? look.tableShading;
  const cell = wChild(container, "tcPr");
  mergeSides(look.cellBorders, wChild(cell, "tcBorders"), BORDER_ATTRIBUTES);
  look.cellShading = shadingOf(cell) ?? look.cellShading;
  look.fills ||= paintsFill(wChild(table, "shd")) || paintsFill(wChild(cell, "shd"));
  if (!conditional) {
    return;
  }
  const run = wChild(container, "rPr");
  for (const name of EMPHASIS) {
    const element = wChild(run, name);
    if (element !== null) {
      look.emphasis.set(name, attributesOf(element, ["val"]));
    }
  }
  const color = wChild(run, "color");
  if (color !== null) {
    const attributes = attributesOf(color, ["val"]);
    look.color = attributes.length === 0 ? look.color : attributes;
  }
};
var isVisibleBorder = (attributes) => {
  const value = attributes.find(([name]) => name === "val")?.[1];
  return value !== undefined && !statesNoBorder(borderStyleFrom(value));
};
var showsSomething = (look) => [...look.tableBorders.values(), ...look.cellBorders.values()].some(isVisibleBorder) || look.fills || [...look.emphasis.values()].some((attributes) => !attributes.some(([, value]) => value === "0" || value === "false"));
var elementXml = (w, name, attributes) => `<${w}:${name}${attributes.map(([attribute, value]) => ` ${w}:${attribute}="${escapeXmlAttribute(value)}"`).join("")}/>`;
var SIDE_ORDER = [
  "top",
  "start",
  "left",
  "bottom",
  "end",
  "right",
  "insideH",
  "insideV",
  "tl2br",
  "tr2bl"
];
var sidesXml = (w, name, sides) => {
  if (sides.size === 0) {
    return "";
  }
  const ordered = [...sides.entries()].toSorted(([left], [right]) => SIDE_ORDER.indexOf(left) - SIDE_ORDER.indexOf(right));
  return `<${w}:${name}>${ordered.map(([side, attributes]) => elementXml(w, side, attributes)).join("")}</${w}:${name}>`;
};
var tablePropertiesXml = (w, look) => {
  const inner = `${sidesXml(w, "tblBorders", look.tableBorders)}${look.tableShading === null ? "" : elementXml(w, "shd", look.tableShading)}${sidesXml(w, "tblCellMar", look.cellMargins)}`;
  return inner === "" ? "" : `<${w}:tblPr>${inner}</${w}:tblPr>`;
};
var cellPropertiesXml = (w, look) => {
  const inner = `${sidesXml(w, "tcBorders", look.cellBorders)}${look.cellShading === null ? "" : elementXml(w, "shd", look.cellShading)}`;
  return inner === "" ? "" : `<${w}:tcPr>${inner}</${w}:tcPr>`;
};
var runPropertiesXml = (w, look) => {
  const inner = `${EMPHASIS.flatMap((name) => {
    const attributes = look.emphasis.get(name);
    return attributes === undefined ? [] : [elementXml(w, name, attributes)];
  }).join("")}${look.color === null ? "" : elementXml(w, "color", look.color)}`;
  return inner === "" ? "" : `<${w}:rPr>${inner}</${w}:rPr>`;
};
var tableStylesOf = (document) => {
  const styles = new Map;
  const ids = new Set;
  const root = document.stylesPath === null || document.stylesXml === null ? undefined : readRawPart(document.stylesPath, document.stylesXml)?.root;
  for (const child of elementChildren(root)) {
    const styleId = wName(child) === "style" ? wAttr(child, "styleId") : null;
    if (styleId === null) {
      continue;
    }
    ids.add(styleId);
    if (wAttr(child, "type") !== "table") {
      continue;
    }
    const isDefault = wAttr(child, "default");
    styles.set(styleId, {
      element: child,
      name: wAttr(wChild(child, "name"), "val"),
      basedOn: wAttr(wChild(child, "basedOn"), "val"),
      isDefault: isDefault === "1" || isDefault === "true"
    });
  }
  return { styles, ids };
};
var flattenedLook = (styles, styleId) => {
  const chain = [];
  const seen = new Set;
  for (let id = styleId;id !== null && !seen.has(id); id = styles.get(id)?.basedOn ?? null) {
    seen.add(id);
    const style = styles.get(id);
    if (style === undefined) {
      break;
    }
    chain.unshift(style);
  }
  const whole = emptyLook();
  const conditional = new Map;
  for (const { element } of chain) {
    readLook(whole, element, { conditional: false });
    for (const part of elementChildren(element)) {
      const type = wName(part) === "tblStylePr" ? wAttr(part, "type") : null;
      if (type === null) {
        continue;
      }
      const look = conditional.get(type) ?? emptyLook();
      readLook(look, part, { conditional: true });
      conditional.set(type, look);
    }
  }
  return { whole, conditional };
};
var sourceTableStylesFor = (template, source) => {
  const own = tableStylesOf(template);
  const theirs = tableStylesOf(source);
  const templateByName = new Map;
  for (const [styleId, { name }] of own.styles) {
    if (name !== null) {
      templateByName.set(name.toLowerCase(), styleId);
    }
  }
  const defaultId = [...theirs.styles.entries()].find(([, { isDefault }]) => isDefault)?.[0] ?? null;
  const outputId = (styleId) => {
    let id = styleId;
    for (let suffix = 1;own.ids.has(id) || id !== styleId && theirs.ids.has(id); suffix += 1) {
      id = `${styleId}${String(suffix)}`;
    }
    return id;
  };
  const resolved = new Map;
  const resolve = (styleId) => {
    const known = resolved.get(styleId);
    if (known !== undefined) {
      return known;
    }
    const style = theirs.styles.get(styleId);
    const { whole, conditional } = flattenedLook(theirs.styles, styleId);
    const shows = style !== undefined && (showsSomething(whole) || [...conditional.values()].some(showsSomething));
    let result = null;
    const sameName = style?.name === null || style?.name === undefined ? undefined : templateByName.get(style.name.toLowerCase());
    if (shows && sameName !== undefined) {
      result = { styleId: sameName, definition: null };
    } else if (shows) {
      const id = outputId(styleId);
      const name = style?.name ?? styleId;
      result = {
        styleId: id,
        definition: (w) => {
          const parts = [...conditional.entries()].filter(([, look]) => showsSomething(look)).map(([type, look]) => `<${w}:tblStylePr ${w}:type="${escapeXmlAttribute(type)}">${runPropertiesXml(w, look)}${tablePropertiesXml(w, look)}${cellPropertiesXml(w, look)}</${w}:tblStylePr>`).join("");
          return `<${w}:style ${w}:type="table" ${w}:styleId="${escapeXmlAttribute(id)}"><${w}:name ${w}:val="${escapeXmlAttribute(name)}"/><${w}:uiPriority ${w}:val="59"/>${tablePropertiesXml(w, whole)}${cellPropertiesXml(w, whole)}${parts}</${w}:style>`;
        }
      };
    }
    resolved.set(styleId, result);
    return result;
  };
  return {
    styleFor: (table) => {
      const stated = wAttr(wChild(wChild(table, "tblPr"), "tblStyle"), "val");
      const styleId = stated ?? defaultId;
      return styleId === null ? null : resolve(styleId)?.styleId ?? null;
    },
    definitions: (prefix, styleIds) => [...resolved.values()].flatMap((entry) => entry === null || entry.definition === null || !styleIds.has(entry.styleId) ? [] : [entry.definition(prefix)])
  };
};
export {
  sourceTableStylesFor
};
