// src/docx/sdtProperties.ts
import {
  CAPTURE,
  dispatchChildrenWithContext,
  keptUnless,
  sequencePositions
} from "./containerChildren.js";
import { narrowEnum, SdtLockSchema } from "./parserEnums.js";
import { parseRunProperties, RUN_PROPERTY_OWNERS } from "./runParser.js";
import { captureVerbatimXml } from "./verbatimCapture.js";
import {
  findChild,
  findChildByLocalName,
  getAttributeAnyPrefix,
  getLocalName,
  parseBooleanElement,
  WORDPROCESSINGML_NAMESPACE_URIS
} from "./xmlParser.js";
function parseListItems(el) {
  const items = [];
  for (const child of el.elements ?? []) {
    if (child.type === "element" && getLocalName(child.name ?? "") === "listItem") {
      const displayText = getAttributeAnyPrefix(child, "displayText");
      const value = getAttributeAnyPrefix(child, "value");
      if (displayText === null && value === null) {
        continue;
      }
      items.push({
        displayText: displayText ?? value ?? "",
        value: value ?? displayText ?? ""
      });
    }
  }
  return items;
}
var W_LOCAL_NAMES = new Set([
  "alias",
  "tag",
  "id",
  "lock",
  "placeholder",
  "docPart",
  "showingPlcHdr",
  "text",
  "date",
  "dateFormat",
  "lid",
  "calendar",
  "storeMappedDataAs",
  "dropDownList",
  "listItem",
  "comboBox",
  "picture",
  "docPartObj",
  "docPartList",
  "docPartCategory",
  "docPartGallery",
  "docPartUnique",
  "group",
  "equation",
  "citation",
  "bibliography",
  "richText"
]);
var W14_LOCAL_NAMES = new Set(["checkbox", "checked"]);
var W15_LOCAL_NAMES = new Set(["repeatingSection", "repeatingSectionItem"]);
function normalizeWordPrefix(raw, source) {
  let out = raw;
  const name = source.name ?? "";
  const colonIdx = name.indexOf(":");
  if (colonIdx > 0) {
    const sourcePrefix = name.slice(0, colonIdx);
    if (sourcePrefix !== "w") {
      out = rewritePrefix(out, sourcePrefix, "w");
    }
  }
  out = normalizeChildrenForLocalNames(out, W_LOCAL_NAMES, "w");
  out = normalizeChildrenForLocalNames(out, W14_LOCAL_NAMES, "w14");
  out = normalizeChildrenForLocalNames(out, W15_LOCAL_NAMES, "w15");
  return out;
}
function rewritePrefix(raw, from, to) {
  const escaped = from.replaceAll(/[$()*+./?[\\\]^{|}]/gu, "\\$&");
  const tagOpen = new RegExp(`<${escaped}:`, "gu");
  const tagClose = new RegExp(`</${escaped}:`, "gu");
  const attr = new RegExp(`(\\s)${escaped}:`, "gu");
  return raw.replaceAll(tagOpen, `<${to}:`).replaceAll(tagClose, `</${to}:`).replaceAll(attr, `$1${to}:`);
}
function normalizeChildrenForLocalNames(raw, localNames, canonical) {
  let out = raw;
  for (const local of localNames) {
    const escapedLocal = local.replaceAll(/[$()*+./?[\\\]^{|}]/gu, "\\$&");
    const opener = new RegExp(`<(\\w+):${escapedLocal}\\b`, "gu");
    const closer = new RegExp(`</(\\w+):${escapedLocal}\\b`, "gu");
    out = out.replaceAll(opener, (_m, prefix) => prefix === canonical ? `<${prefix}:${local}` : `<${canonical}:${local}`);
    out = out.replaceAll(closer, (_m, prefix) => prefix === canonical ? `</${prefix}:${local}` : `</${canonical}:${local}`);
    out = rewriteOpenTagAttrPrefixes(out, canonical, local);
  }
  return out;
}
function rewriteOpenTagAttrPrefixes(raw, canonical, local) {
  const opener = `<${canonical}:${local}`;
  const pieces = [];
  let cursor = 0;
  while (cursor < raw.length) {
    const tagStart = raw.indexOf(opener, cursor);
    if (tagStart === -1) {
      pieces.push(raw.slice(cursor));
      break;
    }
    const afterOpener = raw.codePointAt(tagStart + opener.length);
    const isBoundary = afterOpener === undefined || !(afterOpener >= 48 && afterOpener <= 57 || afterOpener >= 65 && afterOpener <= 90 || afterOpener >= 97 && afterOpener <= 122 || afterOpener === 95);
    if (!isBoundary) {
      pieces.push(raw.slice(cursor, tagStart + opener.length));
      cursor = tagStart + opener.length;
      continue;
    }
    pieces.push(raw.slice(cursor, tagStart + opener.length));
    cursor = tagStart + opener.length;
    let quote = null;
    let atAttrNameBoundary = true;
    while (cursor < raw.length) {
      const ch = raw.charAt(cursor);
      if (quote) {
        pieces.push(ch);
        cursor += 1;
        if (ch === quote) {
          quote = null;
          atAttrNameBoundary = false;
        }
        continue;
      }
      if (ch === '"' || ch === "'") {
        quote = ch;
        pieces.push(ch);
        cursor += 1;
        continue;
      }
      if (ch === ">") {
        pieces.push(ch);
        cursor += 1;
        break;
      }
      if (ch === " " || ch === "\t" || ch === `
` || ch === "\r") {
        pieces.push(ch);
        cursor += 1;
        atAttrNameBoundary = true;
        continue;
      }
      if (atAttrNameBoundary) {
        const tokenStart = cursor;
        while (cursor < raw.length) {
          const c = raw.charAt(cursor);
          if (c === "=" || c === " " || c === "\t" || c === `
` || c === "\r" || c === "/" || c === ">") {
            break;
          }
          cursor += 1;
        }
        const token = raw.slice(tokenStart, cursor);
        const colonIdx = token.indexOf(":");
        if (colonIdx > 0) {
          const prefix = token.slice(0, colonIdx);
          const localAttr = token.slice(colonIdx + 1);
          if (prefix !== canonical && prefix !== "xmlns" && /^\w+$/u.test(prefix) && localAttr.length > 0) {
            pieces.push(`${canonical}:${localAttr}`);
          } else {
            pieces.push(token);
          }
        } else {
          pieces.push(token);
        }
        atAttrNameBoundary = false;
        continue;
      }
      pieces.push(ch);
      cursor += 1;
    }
  }
  return pieces.join("");
}
var CONTROL_KIND_CHILDREN = [
  "equation",
  "comboBox",
  "date",
  "docPartObj",
  "docPartList",
  "dropDownList",
  "picture",
  "richText",
  "text",
  "citation",
  "group",
  "bibliography"
];
var CHECKBOX_CHILD = "checkbox";
var capturedRootName = (xml) => /^<(?:[\w.-]+:)?(?<local>[\w.-]+)/u.exec(xml)?.groups?.["local"];
var preservedSdtChild = (preserved, localName) => preserved?.children?.find(({ xml }) => capturedRootName(xml) === localName)?.xml;
var withoutPreservedSdtChild = (preserved, localName) => {
  const children = (preserved?.children ?? []).filter(({ xml }) => capturedRootName(xml) !== localName);
  return children.length === 0 ? undefined : { children };
};
var statesControlKind = (xml) => {
  const root = capturedRootName(xml);
  return root !== undefined && (root === CHECKBOX_CHILD || CONTROL_KIND_CHILDREN.some((name) => name === root));
};
var captureSdtSiblingMarkers = (sdt) => {
  const beforeParts = [];
  const afterParts = [];
  let sawContent = false;
  for (const child of sdt.elements ?? []) {
    if (child.type !== "element" || !child.name) {
      continue;
    }
    const local = getLocalName(child.name);
    const isWordprocessingChild = WORDPROCESSINGML_NAMESPACE_URIS.has(child.namespaceUri ?? "");
    if (isWordprocessingChild && (local === "sdtPr" || local === "sdtEndPr")) {
      continue;
    }
    if (isWordprocessingChild && local === "sdtContent") {
      sawContent = true;
      continue;
    }
    const xml = captureVerbatimXml(child);
    if (sawContent) {
      afterParts.push(xml);
    } else {
      beforeParts.push(xml);
    }
  }
  return { before: beforeParts.join(""), after: afterParts.join("") };
};
var kind = (read) => (element, props) => {
  read(props, element);
  return CAPTURE;
};
var SDT_PROPERTY_HANDLERS = {
  rPr: CAPTURE,
  alias: (element, props) => {
    const value = getAttributeAnyPrefix(element, "val");
    if (value !== null) {
      props.alias = value;
    }
    return keptUnless(value !== null);
  },
  tag: (element, props) => {
    const value = getAttributeAnyPrefix(element, "val");
    if (value !== null) {
      props.tag = value;
    }
    return keptUnless(value !== null);
  },
  id: (element, props) => {
    const raw = getAttributeAnyPrefix(element, "val");
    const value = raw === null ? Number.NaN : Number.parseInt(raw, 10);
    if (!Number.isNaN(value)) {
      props.id = value;
    }
    return keptUnless(!Number.isNaN(value));
  },
  lock: (element, props) => {
    const value = narrowEnum(getAttributeAnyPrefix(element, "val"), SdtLockSchema);
    if (value !== undefined) {
      props.lock = value;
    }
    return keptUnless(value !== undefined);
  },
  placeholder: (element, props) => {
    const value = getAttributeAnyPrefix(findChild(element, "w", "docPart"), "val");
    if (value !== null) {
      props.placeholder = value;
    }
    return keptUnless(value !== null);
  },
  temporary: CAPTURE,
  showingPlcHdr: (element, props) => {
    props.showingPlaceholder = parseBooleanElement(element, "w");
  },
  dataBinding: CAPTURE,
  label: CAPTURE,
  tabIndex: CAPTURE,
  equation: kind(() => {}),
  comboBox: kind((props, element) => {
    props.sdtType = "comboBox";
    props.listItems = parseListItems(element);
    readLastValue(element, props);
  }),
  date: kind((props, element) => {
    props.sdtType = "date";
    const format = getAttributeAnyPrefix(findChild(element, "w", "dateFormat"), "val");
    if (format !== null) {
      props.dateFormat = format;
    }
    const fullDate = getAttributeAnyPrefix(element, "fullDate");
    if (fullDate !== null) {
      props.dateValueISO = fullDate;
    }
  }),
  docPartObj: kind((props) => {
    props.sdtType = "buildingBlockGallery";
  }),
  docPartList: kind((props) => {
    props.sdtType = "buildingBlockGallery";
  }),
  dropDownList: kind((props, element) => {
    props.sdtType = "dropdown";
    props.listItems = parseListItems(element);
    readLastValue(element, props);
  }),
  picture: kind((props) => {
    props.sdtType = "picture";
  }),
  richText: kind(() => {}),
  text: kind((props) => {
    props.sdtType = "plainText";
  }),
  citation: kind(() => {}),
  group: kind((props) => {
    props.sdtType = "group";
  }),
  bibliography: kind(() => {})
};
var SDT_PROPERTY_UNDECLARED = {
  [CHECKBOX_CHILD]: kind((props, element) => {
    props.sdtType = "checkbox";
    const state = findChild(element, "w14", "checked") ?? findChild(element, "w", "checked");
    props.checked = state === null ? false : parseBooleanElement(state, "w14");
  })
};
function parseSdtProperties(sdtPr, sdtEndPr) {
  const props = { sdtType: "richText" };
  if (sdtPr) {
    const preserved = dispatchChildrenWithContext({
      element: sdtPr,
      container: "content-control-properties",
      handlers: SDT_PROPERTY_HANDLERS,
      capturePosition: sequencePositions("content-control-properties", sdtPr),
      undeclared: SDT_PROPERTY_UNDECLARED,
      context: props
    });
    if (preserved !== undefined) {
      props.preserved = preserved;
    }
  }
  if (sdtEndPr) {
    props.rawEndPropertiesXml = normalizeWordPrefix(captureVerbatimXml(sdtEndPr), sdtEndPr);
    const runProperties = parseRunProperties(findChildByLocalName(sdtEndPr, "rPr"), null, RUN_PROPERTY_OWNERS.standalone);
    props.endProperties = runProperties === undefined ? {} : { runProperties };
  }
  return props;
}
function readLastValue(element, props) {
  const lastValue = getAttributeAnyPrefix(element, "lastValue");
  if (lastValue !== null) {
    props.dropdownLastValue = lastValue;
  }
}
export {
  captureSdtSiblingMarkers,
  parseSdtProperties,
  preservedSdtChild,
  statesControlKind,
  withoutPreservedSdtChild
};
