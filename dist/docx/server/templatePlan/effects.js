// src/docx/server/templatePlan/effects.ts
import { getLocalName } from "../../xmlParser.js";
import {
  elementChildren,
  integerOrNull,
  isW,
  rangeOf,
  spliceXml,
  wAttr,
  wChild
} from "./xml.js";
var WORD_2010_NAMESPACE = "http://schemas.microsoft.com/office/word/2010/wordml";
var TEXT_EFFECTS = [
  "glow",
  "shadow",
  "reflection",
  "textOutline",
  "textFill",
  "scene3d",
  "props3d"
];
var isEffect = (element, effect) => element.type === "element" && element.namespaceUri === WORD_2010_NAMESPACE && getLocalName(element.name) === effect;
var effectChild = (element, name) => elementChildren(element).find((child) => isEffect(child, name)) ?? null;
var effectAttr = (element, name) => {
  for (const [key, value] of Object.entries(element.attributes ?? {})) {
    if (value !== undefined && (key === name || key.endsWith(`:${name}`))) {
      return String(value);
    }
  }
  return null;
};
var allZero = (element, names) => names.every((name) => Number(effectAttr(element, name) ?? Number.NaN) === 0);
var zeroOrAbsent = (element, name) => {
  const value = effectAttr(element, name);
  return value === null || Number(value) === 0;
};
var FULLY_TRANSPARENT = 1e5;
var drawnTransparent = (element) => elementChildren(element).some((colour) => {
  const alpha = isEffect(colour, "srgbClr") || isEffect(colour, "schemeClr") ? effectChild(colour, "alpha") : null;
  return alpha !== null && Number(effectAttr(alpha, "val")) === FULLY_TRANSPARENT;
});
var ZERO_SIZE = ["blurRad", "dist", "sx", "sy"];
var flatProperties = (props3d) => zeroOrAbsent(props3d, "extrusionH") && zeroOrAbsent(props3d, "contourW") && effectChild(props3d, "bevelT") === null && effectChild(props3d, "bevelB") === null;
var defaultCamera = (scene3d) => {
  const camera = effectChild(scene3d, "camera");
  const rotation = camera === null ? null : effectChild(camera, "rot");
  return camera !== null && effectAttr(camera, "prst") === "orthographicFront" && (rotation === null || allZero(rotation, ["lat", "lon", "rev"]));
};
var HEX_COLOUR = /^[0-9a-f]{6}$/iu;
var fillIsRunColour = (textFill, runProperties) => {
  const fills = elementChildren(textFill);
  const solid = fills.length === 1 ? effectChild(textFill, "solidFill") : null;
  const colours = solid === null ? [] : elementChildren(solid);
  const colour = colours.length === 1 ? effectChild(solid ?? textFill, "srgbClr") : null;
  const stated = wChild(runProperties, "color");
  const filled = colour === null ? null : effectAttr(colour, "val");
  const run = wAttr(stated, "val");
  return colour !== null && elementChildren(colour).length === 0 && filled !== null && run !== null && wAttr(stated, "themeColor") === null && HEX_COLOUR.test(filled) && filled.toLowerCase() === run.toLowerCase();
};
var showsNothing = (effect, element, runProperties) => {
  switch (effect) {
    case "glow":
      return allZero(element, ["rad"]) || drawnTransparent(element);
    case "shadow":
      return allZero(element, ZERO_SIZE) || drawnTransparent(element);
    case "reflection":
      return allZero(element, ZERO_SIZE);
    case "textOutline": {
      const solid = effectChild(element, "solidFill");
      return allZero(element, ["w"]) || solid !== null && drawnTransparent(solid) || effectChild(element, "noFill") !== null && solid === null && effectChild(element, "gradFill") === null;
    }
    case "textFill":
      return fillIsRunColour(element, runProperties);
    case "props3d":
      return flatProperties(element);
    case "scene3d": {
      const props3d = effectChild(runProperties, "props3d");
      return defaultCamera(element) && (props3d === null || flatProperties(props3d));
    }
    default:
      return effect;
  }
};
var ownerOf = (element, owner) => {
  if (isW(element, "abstractNum")) {
    return {
      kind: "level",
      abstractNumId: integerOrNull(wAttr(element, "abstractNumId")),
      ilvl: null
    };
  }
  if (isW(element, "lvl")) {
    return {
      kind: "level",
      abstractNumId: owner.kind === "level" ? owner.abstractNumId : null,
      ilvl: integerOrNull(wAttr(element, "ilvl"))
    };
  }
  if (isW(element, "style")) {
    return { kind: "style", styleId: wAttr(element, "styleId") };
  }
  return isW(element, "docDefaults") ? { kind: "defaults" } : owner;
};
var invisibleEffectsOf = (runProperties) => {
  const found = new Set;
  for (const effect of TEXT_EFFECTS) {
    const stated = effectChild(runProperties, effect);
    if (stated !== null && showsNothing(effect, stated, runProperties)) {
      found.add(stated);
    }
  }
  return found;
};
var findInvisibleEffects = ({ root }) => {
  const found = [];
  const stack = [
    { element: root, owner: { kind: "text" } }
  ];
  for (let next = stack.pop();next !== undefined; next = stack.pop()) {
    const { element } = next;
    const owner = ownerOf(element, next.owner);
    const children = elementChildren(element);
    if (isW(element, "rPr")) {
      for (const effect of TEXT_EFFECTS) {
        const stated = effectChild(element, effect);
        const range = stated === null ? null : rangeOf(stated);
        if (stated !== null && range !== null && showsNothing(effect, stated, element)) {
          found.push({ effect, owner, range });
        }
      }
    }
    for (let index = children.length - 1;index >= 0; index -= 1) {
      const child = children[index];
      if (child !== undefined) {
        stack.push({ element: child, owner });
      }
    }
  }
  return found.toSorted((left, right) => left.range.start - right.range.start);
};
var removeInvisibleEffects = (part) => {
  const removed = findInvisibleEffects(part);
  if (removed.length === 0) {
    return { xml: part.xml, removed };
  }
  const xml = spliceXml(part.xml, removed.map(({ range }) => ({ ...range, newXml: "" })));
  return xml === null ? null : { xml, removed };
};
var countEffects = (part, effects) => TEXT_EFFECTS.map((effect) => ({
  part,
  effect,
  count: effects.filter((found) => found.effect === effect).length
})).filter(({ count }) => count > 0);
export {
  TEXT_EFFECTS,
  countEffects,
  findInvisibleEffects,
  invisibleEffectsOf,
  removeInvisibleEffects
};
