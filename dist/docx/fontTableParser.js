// src/docx/fontTableParser.ts
import {
  attributeRemainder,
  DERIVED_PART_ROOT_ATTRIBUTES
} from "./attributeRemainder.js";
import {
  CAPTURE,
  dispatchChildrenWithContext
} from "./containerChildren.js";
import { getAttribute, parseXmlDocument } from "./xmlParser.js";
var FONT_FAMILIES = [
  "decorative",
  "modern",
  "roman",
  "script",
  "swiss",
  "auto"
];
var FONT_PITCHES = ["default", "fixed", "variable"];
var MODELLED_FONT_ATTRIBUTES = new Set(["name"]);
var parseFontTable = (xml) => {
  if (!xml) {
    return;
  }
  const root = parseXmlDocument(xml);
  if (!root) {
    return;
  }
  const fonts = [];
  const preserved = dispatchChildrenWithContext({
    element: root,
    container: "w:fonts",
    capturePosition: () => fonts.length,
    handlers: FONT_TABLE_HANDLERS,
    context: fonts
  });
  const preservedAttributes = attributeRemainder({
    element: root,
    modelled: DERIVED_PART_ROOT_ATTRIBUTES
  });
  if (fonts.length === 0 && preserved === undefined && preservedAttributes === undefined) {
    return;
  }
  return {
    fonts,
    ...preserved === undefined ? {} : { preserved },
    ...preservedAttributes === undefined ? {} : { preservedAttributes }
  };
};
var parseFont = (element) => {
  const name = getAttribute(element, "w", "name");
  if (!name) {
    return;
  }
  const walk = { font: { name }, modelled: 0 };
  const preserved = dispatchChildrenWithContext({
    element,
    container: "w:font",
    capturePosition: () => walk.modelled,
    handlers: FONT_HANDLERS,
    context: walk
  });
  const { font } = walk;
  if (preserved !== undefined) {
    font.preserved = preserved;
  }
  const preservedAttributes = attributeRemainder({
    element,
    modelled: MODELLED_FONT_ATTRIBUTES
  });
  if (preservedAttributes !== undefined) {
    font.preservedAttributes = preservedAttributes;
  }
  return font;
};
var value = (element) => getAttribute(element, "w", "val") ?? undefined;
var charsetOf = (element) => {
  const val = value(element);
  const characterSet = getAttribute(element, "w", "characterSet") ?? undefined;
  return {
    ...val === undefined ? {} : { val },
    ...characterSet === undefined ? {} : { characterSet }
  };
};
var embedOf = (element) => {
  const id = getAttribute(element, "r", "id");
  if (!id) {
    return;
  }
  const fontKey = getAttribute(element, "w", "fontKey") ?? undefined;
  const subsetted = getAttribute(element, "w", "subsetted");
  return {
    id,
    ...fontKey === undefined ? {} : { fontKey },
    ...subsetted === null || subsetted === undefined ? {} : {
      subsetted: subsetted === "true" || subsetted === "1" || subsetted === "on"
    }
  };
};
var SIGNATURE_ATTRIBUTES = [
  "usb0",
  "usb1",
  "usb2",
  "usb3",
  "csb0",
  "csb1"
];
var signatureOf = (element) => {
  const signature = {};
  for (const attribute of SIGNATURE_ATTRIBUTES) {
    const carried = getAttribute(element, "w", attribute);
    if (carried !== null && carried !== undefined) {
      signature[attribute] = carried;
    }
  }
  return Object.keys(signature).length === 0 ? undefined : signature;
};
var narrow = (carried, members) => members.find((member) => member === carried);
var FONT_TABLE_HANDLERS = {
  font: (element, fonts) => {
    const font = parseFont(element);
    if (font) {
      fonts.push(font);
    }
  }
};
var read = (walk, key, carried) => {
  if (carried === undefined) {
    return;
  }
  walk.font[key] = carried;
  walk.modelled += 1;
};
var FONT_HANDLERS = {
  altName: (child, walk) => read(walk, "altName", value(child)),
  panose1: (child, walk) => read(walk, "panose1", value(child)),
  charset: (child, walk) => read(walk, "charset", charsetOf(child)),
  family: (child, walk) => read(walk, "family", narrow(value(child), FONT_FAMILIES)),
  notTrueType: CAPTURE,
  pitch: (child, walk) => read(walk, "pitch", narrow(value(child), FONT_PITCHES)),
  sig: (child, walk) => read(walk, "sig", signatureOf(child)),
  embedRegular: (child, walk) => read(walk, "embedRegular", embedOf(child)),
  embedBold: (child, walk) => read(walk, "embedBold", embedOf(child)),
  embedItalic: (child, walk) => read(walk, "embedItalic", embedOf(child)),
  embedBoldItalic: (child, walk) => read(walk, "embedBoldItalic", embedOf(child))
};
export {
  parseFontTable
};
