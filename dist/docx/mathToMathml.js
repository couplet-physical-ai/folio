// src/docx/mathToMathml.ts
import { escapeXmlText } from "@stll/docx-core";
import { assertXmlResourceLimits } from "@stll/docx-core/xml/limits";
import { resolveHighlightColor } from "../utils/colorResolver.js";
import {
  findChildByLocalName,
  findChildByNamespaceUri,
  getAttributeByNamespaceUri,
  getLocalName,
  getNamespaceUri,
  getTextContent,
  parseXmlDocument,
  WORDPROCESSINGML_NAMESPACE_URIS
} from "./xmlParser.js";
var MATH_NAMESPACE_URIS = new Set([
  "http://schemas.openxmlformats.org/officeDocument/2006/math",
  "http://purl.oclc.org/ooxml/officeDocument/math"
]);
function sharedMathRunFontSize(ommlXml) {
  assertXmlResourceLimits({ xml: ommlXml });
  const root = parseXmlDocument(ommlXml);
  if (!root || !MATH_NAMESPACE_URIS.has(getNamespaceUri(root) ?? "") || getLocalName(root.name) !== "oMath" && getLocalName(root.name) !== "oMathPara") {
    return;
  }
  let sharedHalfPoints;
  let hasRun = false;
  let hasMixedSize = false;
  const visit = (element) => {
    if (hasMixedSize) {
      return;
    }
    if (element.type === "element" && MATH_NAMESPACE_URIS.has(getNamespaceUri(element) ?? "") && getLocalName(element.name) === "r") {
      hasRun = true;
      const runProperties = findChildByNamespaceUri(element, WORDPROCESSINGML_NAMESPACE_URIS, "rPr");
      const size = findChildByNamespaceUri(runProperties, WORDPROCESSINGML_NAMESPACE_URIS, "sz");
      const halfPoints = Number(getAttributeByNamespaceUri(size, WORDPROCESSINGML_NAMESPACE_URIS, "val"));
      if (!Number.isFinite(halfPoints) || halfPoints <= 0) {
        hasMixedSize = true;
        return;
      }
      if (sharedHalfPoints === undefined) {
        sharedHalfPoints = halfPoints;
      } else if (sharedHalfPoints !== halfPoints) {
        hasMixedSize = true;
        return;
      }
    }
    for (const child of element.elements ?? []) {
      visit(child);
    }
  };
  visit(root);
  if (!hasRun || hasMixedSize || sharedHalfPoints === undefined) {
    return;
  }
  return sharedHalfPoints / 2;
}
var MATH_VARIANTS = {
  plain: "normal",
  bold: "bold",
  italic: "italic",
  boldItalic: "bold-italic"
};
var MATH_ON_VALUES = new Set(["1", "on", "true"]);
function ommlToMathml(omml) {
  const local = omml.name ? getLocalName(omml.name) : "";
  if (local !== "oMath" && local !== "oMathPara") {
    return null;
  }
  const isBlock = local === "oMathPara";
  let bodyMathml;
  if (isBlock) {
    const oMathChildren = (omml.elements ?? []).filter((child) => child.type === "element" && getLocalName(child.name ?? "") === "oMath");
    if (oMathChildren.length > 0) {
      bodyMathml = oMathChildren.map((child) => renderChildren(child)).join("");
    } else {
      bodyMathml = renderChildren(omml);
    }
  } else {
    bodyMathml = renderChildren(omml);
  }
  if (!bodyMathml) {
    return null;
  }
  const displayAttr = isBlock ? ' display="block"' : "";
  return `<math xmlns="http://www.w3.org/1998/Math/MathML"${displayAttr}>${bodyMathml}</math>`;
}
var layoutNodeOf = (element) => {
  const tag = getLocalName(element.name);
  switch (tag) {
    case "mi":
    case "mn":
    case "mo": {
      const text = getTextContent(element);
      const variant = element.attributes?.["mathvariant"];
      return {
        kind: "token",
        text,
        italic: variant === "italic" || variant === "bold-italic" || variant === undefined && tag === "mi" && [...text].length === 1,
        bold: variant === "bold" || variant === "bold-italic",
        operator: tag === "mo"
      };
    }
    case "mspace":
      return { kind: "space" };
    default:
      return {
        kind: "group",
        tag,
        children: (element.elements ?? []).filter(({ type }) => type === "element").map(layoutNodeOf)
      };
  }
};
var projectMathLayout = (ommlXml) => {
  const omml = parseXmlDocument(ommlXml);
  const markup = omml === null ? null : ommlToMathml(omml);
  const tree = markup === null ? null : parseXmlDocument(markup);
  return tree === null ? undefined : layoutNodeOf(tree);
};
var MATH_OPERATOR_HINT = new Set([
  "+",
  "-",
  "=",
  "<",
  ">",
  "≤",
  "≥",
  "≠",
  "±",
  "×",
  "÷",
  "·",
  "∙",
  "/",
  "*",
  "(",
  ")",
  "[",
  "]",
  "{",
  "}",
  "|",
  ",",
  ";",
  ":",
  "→",
  "←",
  "↔",
  "⇒",
  "⇐",
  "∈",
  "∉",
  "⊂",
  "⊃",
  "∪",
  "∩",
  "∀",
  "∃",
  "∂",
  "∇",
  "∞",
  "…"
]);
function renderElement(el) {
  if (el.type === "text") {
    return escapeXmlText(textValue(el));
  }
  if (el.type !== "element") {
    return "";
  }
  const local = el.name ? getLocalName(el.name) : "";
  switch (local) {
    case "oMath":
    case "oMathPara":
      return renderChildren(el);
    case "r":
      return renderRun(el);
    case "t":
      return escapeXmlText(extractText(el));
    case "f":
      return renderFraction(el);
    case "num":
    case "den":
      return wrapMrow(renderChildren(el));
    case "sSup":
      return renderScript(el, "msup");
    case "sSub":
      return renderScript(el, "msub");
    case "sSubSup":
      return renderSubSup(el);
    case "sPre":
      return renderPreScript(el);
    case "rad":
      return renderRadical(el);
    case "deg":
    case "e":
    case "sup":
    case "sub":
    case "fName":
    case "lim":
      return wrapMrow(renderChildren(el));
    case "nary":
      return renderNary(el);
    case "d":
      return renderDelimiter(el);
    case "m":
      return renderMatrix(el);
    case "mr":
      return renderMatrixRow(el);
    case "acc":
      return renderAccent(el);
    case "bar":
      return renderBar(el);
    case "groupChr":
      return renderGroupChr(el);
    case "limLow":
      return renderLimLow(el);
    case "limUpp":
      return renderLimUpp(el);
    case "func":
      return renderChildren(el);
    case "box":
    case "borderBox":
    case "eqArr":
      return wrapMrow(renderChildren(el));
    case "rPr":
    case "ctrlPr":
    case "fPr":
    case "naryPr":
    case "dPr":
    case "rPrChange":
    case "mPr":
    case "accPr":
    case "barPr":
    case "groupChrPr":
    case "limLowPr":
    case "limUppPr":
    case "sSupPr":
    case "sSubPr":
    case "sSubSupPr":
    case "sPrePr":
    case "radPr":
    case "boxPr":
    case "borderBoxPr":
    case "eqArrPr":
    case "oMathParaPr":
    case "funcPr":
      return "";
    default:
      return renderChildren(el);
  }
}
function renderChildren(el) {
  if (!el.elements) {
    return "";
  }
  let out = "";
  for (const child of el.elements) {
    out += renderElement(child);
  }
  return out;
}
function renderRun(run) {
  const tElems = (run.elements ?? []).filter((c) => c.type === "element" && getLocalName(c.name ?? "") === "t");
  if (tElems.length === 0) {
    return "";
  }
  let out = "";
  for (const tEl of tElems) {
    out += tokenizeMathText(extractText(tEl));
  }
  const properties = findChildByNamespaceUri(run, MATH_NAMESPACE_URIS, "rPr");
  const normal = findChildByNamespaceUri(properties, MATH_NAMESPACE_URIS, "nor");
  const normalValue = normal ? getAttributeByNamespaceUri(normal, MATH_NAMESPACE_URIS, "val")?.toLowerCase() ?? "1" : undefined;
  const enablesMathStyle = normalValue !== undefined && MATH_ON_VALUES.has(normalValue);
  const style = findChildByNamespaceUri(properties, MATH_NAMESPACE_URIS, "sty");
  const styleValue = getAttributeByNamespaceUri(style, MATH_NAMESPACE_URIS, "val");
  const wordProperties = findChildByNamespaceUri(run, WORDPROCESSINGML_NAMESPACE_URIS, "rPr");
  let mathVariant;
  if (enablesMathStyle) {
    mathVariant = normalTextVariant(wordProperties);
  } else {
    switch (styleValue) {
      case "p":
        mathVariant = MATH_VARIANTS.plain;
        break;
      case "b":
        mathVariant = MATH_VARIANTS.bold;
        break;
      case "i":
        mathVariant = MATH_VARIANTS.italic;
        break;
      case "bi":
        mathVariant = MATH_VARIANTS.boldItalic;
        break;
    }
  }
  const color = runColor(wordProperties);
  const background = runBackground(wordProperties);
  const tokenAttributes = (mathVariant === undefined ? "" : ` mathvariant="${mathVariant}"`) + (color === undefined ? "" : ` mathcolor="${color}"`) + (background === undefined ? "" : ` mathbackground="${background}"`);
  if (!tokenAttributes) {
    return out;
  }
  const styled = out.replaceAll(/<(mi|mn|mo)>/gu, `<$1${tokenAttributes}>`);
  return background === undefined ? styled : styled.replaceAll(MATH_SPACE, `<mspace width="0.2em" mathbackground="${background}"/>`);
}
function normalTextVariant(wordProperties) {
  const bold = wordToggle(wordProperties, "b");
  const italic = wordToggle(wordProperties, "i");
  if (bold && italic) {
    return MATH_VARIANTS.boldItalic;
  }
  if (bold) {
    return MATH_VARIANTS.bold;
  }
  return italic ? MATH_VARIANTS.italic : MATH_VARIANTS.plain;
}
function wordToggle(wordProperties, localName) {
  const toggle = findChildByNamespaceUri(wordProperties, WORDPROCESSINGML_NAMESPACE_URIS, localName);
  if (!toggle) {
    return false;
  }
  const value = getAttributeByNamespaceUri(toggle, WORDPROCESSINGML_NAMESPACE_URIS, "val");
  if (value === null) {
    return true;
  }
  return MATH_ON_VALUES.has(value.toLowerCase());
}
var HEX_COLOR = /^[0-9A-Fa-f]{6}$/u;
function hexColor(value) {
  return value !== null && HEX_COLOR.test(value) ? `#${value.toUpperCase()}` : undefined;
}
function runColor(wordProperties) {
  const color = findChildByNamespaceUri(wordProperties, WORDPROCESSINGML_NAMESPACE_URIS, "color");
  return hexColor(getAttributeByNamespaceUri(color, WORDPROCESSINGML_NAMESPACE_URIS, "val"));
}
var SHADING_BACKGROUND_ATTRIBUTE = new Map([
  ["clear", "fill"],
  ["solid", "color"]
]);
function runBackground(wordProperties) {
  const highlight = findChildByNamespaceUri(wordProperties, WORDPROCESSINGML_NAMESPACE_URIS, "highlight");
  const highlightColor = resolveHighlightColor(getAttributeByNamespaceUri(highlight, WORDPROCESSINGML_NAMESPACE_URIS, "val") ?? undefined);
  if (highlightColor) {
    return highlightColor;
  }
  const shading = findChildByNamespaceUri(wordProperties, WORDPROCESSINGML_NAMESPACE_URIS, "shd");
  if (!shading) {
    return;
  }
  const pattern = getAttributeByNamespaceUri(shading, WORDPROCESSINGML_NAMESPACE_URIS, "val");
  const attribute = SHADING_BACKGROUND_ATTRIBUTE.get(pattern ?? "");
  if (attribute === undefined) {
    return;
  }
  const background = hexColor(getAttributeByNamespaceUri(shading, WORDPROCESSINGML_NAMESPACE_URIS, attribute));
  return background === "#FFFFFF" && attribute === "fill" ? undefined : background;
}
function controlColor(properties) {
  const control = findChildByNamespaceUri(properties, MATH_NAMESPACE_URIS, "ctrlPr");
  return runColor(findChildByNamespaceUri(control, WORDPROCESSINGML_NAMESPACE_URIS, "rPr"));
}
function controlOperator(character, color) {
  const colorAttribute = color === undefined ? "" : ` mathcolor="${color}"`;
  return `<mo${colorAttribute}>${escapeXmlText(character)}</mo>`;
}
function naryLimitHidden(naryProperties, localName) {
  const flag = findChildByNamespaceUri(naryProperties, MATH_NAMESPACE_URIS, localName);
  if (!flag) {
    return false;
  }
  const value = getAttributeByNamespaceUri(flag, MATH_NAMESPACE_URIS, "val");
  return value === null || MATH_ON_VALUES.has(value.toLowerCase());
}
var MATH_SPACE = '<mspace width="0.2em"/>';
function tokenizeMathText(text) {
  if (!text) {
    return "";
  }
  let out = "";
  let buf = "";
  let bufKind = null;
  const flush = () => {
    if (!buf) {
      return;
    }
    if (bufKind === "digit") {
      out += `<mn>${escapeXmlText(buf)}</mn>`;
    } else {
      out += `<mi>${escapeXmlText(buf)}</mi>`;
    }
    buf = "";
    bufKind = null;
  };
  for (const ch of text) {
    if (ch === " " || ch === "\t" || ch === `
`) {
      flush();
      out += MATH_SPACE;
      continue;
    }
    const kind = classifyChar(ch);
    if (kind === "operator") {
      flush();
      out += `<mo>${escapeXmlText(ch)}</mo>`;
      continue;
    }
    if (kind === "digit") {
      bufKind = "digit";
      buf += ch;
      continue;
    }
    flush();
    out += `<mi>${escapeXmlText(ch)}</mi>`;
  }
  flush();
  return out;
}
function classifyChar(ch) {
  if (ch >= "0" && ch <= "9") {
    return "digit";
  }
  if (ch === ".") {
    return "digit";
  }
  if (MATH_OPERATOR_HINT.has(ch)) {
    return "operator";
  }
  const code = ch.codePointAt(0) ?? 0;
  if (code >= 65 && code <= 90 || code >= 97 && code <= 122 || code >= 913 && code <= 937 || code >= 945 && code <= 969 || code >= 1488 && code <= 1514 || code >= 8448 && code <= 8527 || code >= 119808 && code <= 120831) {
    return "letter";
  }
  return "operator";
}
function renderFraction(el) {
  const num = findChildByLocalName(el, "num");
  const den = findChildByLocalName(el, "den");
  const numMml = num ? wrapMrow(renderChildren(num)) : "<mrow/>";
  const denMml = den ? wrapMrow(renderChildren(den)) : "<mrow/>";
  const fPr = findChildByLocalName(el, "fPr");
  const typeEl = fPr ? findChildByLocalName(fPr, "type") : null;
  const type = typeEl ? getAttrValue(typeEl, "val") : null;
  const attrs = type === "noBar" ? ' linethickness="0"' : "";
  return `<mfrac${attrs}>${numMml}${denMml}</mfrac>`;
}
function renderScript(el, tag) {
  const base = findChildByLocalName(el, "e");
  const script = findChildByLocalName(el, tag === "msup" ? "sup" : "sub");
  const baseMml = base ? wrapMrow(renderChildren(base)) : "<mrow/>";
  const scriptMml = script ? wrapMrow(renderChildren(script)) : "<mrow/>";
  return `<${tag}>${baseMml}${scriptMml}</${tag}>`;
}
function renderSubSup(el) {
  const base = findChildByLocalName(el, "e");
  const sub = findChildByLocalName(el, "sub");
  const sup = findChildByLocalName(el, "sup");
  const baseMml = base ? wrapMrow(renderChildren(base)) : "<mrow/>";
  const subMml = sub ? wrapMrow(renderChildren(sub)) : "<mrow/>";
  const supMml = sup ? wrapMrow(renderChildren(sup)) : "<mrow/>";
  return `<msubsup>${baseMml}${subMml}${supMml}</msubsup>`;
}
function renderPreScript(el) {
  const base = findChildByLocalName(el, "e");
  const sub = findChildByLocalName(el, "sub");
  const sup = findChildByLocalName(el, "sup");
  const baseMml = base ? wrapMrow(renderChildren(base)) : "<mrow/>";
  const subMml = sub ? wrapMrow(renderChildren(sub)) : "<none/>";
  const supMml = sup ? wrapMrow(renderChildren(sup)) : "<none/>";
  return `<mmultiscripts>${baseMml}<mprescripts/>${subMml}${supMml}</mmultiscripts>`;
}
function renderRadical(el) {
  const deg = findChildByLocalName(el, "deg");
  const radicand = findChildByLocalName(el, "e");
  const radMml = radicand ? wrapMrow(renderChildren(radicand)) : "<mrow/>";
  const degText = deg ? renderChildren(deg) : "";
  if (!deg || !degText) {
    return `<msqrt>${radMml}</msqrt>`;
  }
  return `<mroot>${radMml}${wrapMrow(degText)}</mroot>`;
}
function renderNary(el) {
  const naryPr = findChildByLocalName(el, "naryPr");
  const sub = naryLimitHidden(naryPr, "subHide") ? null : findChildByLocalName(el, "sub");
  const sup = naryLimitHidden(naryPr, "supHide") ? null : findChildByLocalName(el, "sup");
  const body = findChildByLocalName(el, "e");
  const chrEl = naryPr ? findChildByLocalName(naryPr, "chr") : null;
  const chr = (chrEl ? getAttrValue(chrEl, "val") : null) || "∫";
  const limLocEl = naryPr ? findChildByLocalName(naryPr, "limLoc") : null;
  const limLoc = (limLocEl ? getAttrValue(limLocEl, "val") : null) || "subSup";
  const opMml = controlOperator(chr, controlColor(naryPr));
  const subMml = sub ? wrapMrow(renderChildren(sub)) : "";
  const supMml = sup ? wrapMrow(renderChildren(sup)) : "";
  const bodyMml = body ? wrapMrow(renderChildren(body)) : "<mrow/>";
  let nary;
  if (subMml && supMml) {
    nary = limLoc === "undOvr" ? `<munderover>${opMml}${subMml}${supMml}</munderover>` : `<msubsup>${opMml}${subMml}${supMml}</msubsup>`;
  } else if (subMml) {
    nary = limLoc === "undOvr" ? `<munder>${opMml}${subMml}</munder>` : `<msub>${opMml}${subMml}</msub>`;
  } else if (supMml) {
    nary = limLoc === "undOvr" ? `<mover>${opMml}${supMml}</mover>` : `<msup>${opMml}${supMml}</msup>`;
  } else {
    nary = opMml;
  }
  return `<mrow>${nary}${bodyMml}</mrow>`;
}
function renderDelimiter(el) {
  const dPr = findChildByLocalName(el, "dPr");
  const begChrEl = dPr ? findChildByLocalName(dPr, "begChr") : null;
  const endChrEl = dPr ? findChildByLocalName(dPr, "endChr") : null;
  const sepChrEl = dPr ? findChildByLocalName(dPr, "sepChr") : null;
  const begChr = begChrEl ? getAttrValue(begChrEl, "val") ?? "(" : "(";
  const endChr = endChrEl ? getAttrValue(endChrEl, "val") ?? ")" : ")";
  const sepChr = sepChrEl ? getAttrValue(sepChrEl, "val") ?? "|" : "|";
  const children = (el.elements ?? []).filter((c) => c.type === "element" && getLocalName(c.name ?? "") === "e");
  const parts = children.map((c) => wrapMrow(renderChildren(c)));
  const color = controlColor(dPr);
  const inner = parts.join(controlOperator(sepChr, color));
  return `<mrow>${controlOperator(begChr, color)}${inner}${controlOperator(endChr, color)}</mrow>`;
}
function renderMatrix(el) {
  const rows = (el.elements ?? []).filter((c) => c.type === "element" && getLocalName(c.name ?? "") === "mr");
  const body = rows.map(renderMatrixRow).join("");
  return `<mtable>${body}</mtable>`;
}
function renderMatrixRow(row) {
  const cells = (row.elements ?? []).filter((c) => c.type === "element" && getLocalName(c.name ?? "") === "e");
  const body = cells.map((c) => `<mtd>${renderChildren(c)}</mtd>`).join("");
  return `<mtr>${body}</mtr>`;
}
function renderAccent(el) {
  const accPr = findChildByLocalName(el, "accPr");
  const chrEl = accPr ? findChildByLocalName(accPr, "chr") : null;
  const chr = chrEl ? getAttrValue(chrEl, "val") ?? "̂" : "̂";
  const base = findChildByLocalName(el, "e");
  const baseMml = base ? wrapMrow(renderChildren(base)) : "<mrow/>";
  return `<mover accent="true">${baseMml}<mo>${escapeXmlText(chr)}</mo></mover>`;
}
function renderBar(el) {
  const barPr = findChildByLocalName(el, "barPr");
  const posEl = barPr ? findChildByLocalName(barPr, "pos") : null;
  const pos = posEl ? getAttrValue(posEl, "val") ?? "bot" : "bot";
  const base = findChildByLocalName(el, "e");
  const baseMml = base ? wrapMrow(renderChildren(base)) : "<mrow/>";
  const bar = '<mo stretchy="true">¯</mo>';
  return pos === "bot" ? `<munder>${baseMml}${bar}</munder>` : `<mover>${baseMml}${bar}</mover>`;
}
function renderGroupChr(el) {
  const groupChrPr = findChildByLocalName(el, "groupChrPr");
  const posEl = groupChrPr ? findChildByLocalName(groupChrPr, "pos") : null;
  const pos = posEl ? getAttrValue(posEl, "val") ?? "bot" : "bot";
  const chrEl = groupChrPr ? findChildByLocalName(groupChrPr, "chr") : null;
  const defaultChr = pos === "top" ? "⏞" : "⏟";
  const chr = chrEl ? getAttrValue(chrEl, "val") ?? defaultChr : defaultChr;
  const base = findChildByLocalName(el, "e");
  const baseMml = base ? wrapMrow(renderChildren(base)) : "<mrow/>";
  const grouper = `<mo stretchy="true">${escapeXmlText(chr)}</mo>`;
  return pos === "top" ? `<mover>${baseMml}${grouper}</mover>` : `<munder>${baseMml}${grouper}</munder>`;
}
function renderLimLow(el) {
  const base = findChildByLocalName(el, "e");
  const lim = findChildByLocalName(el, "lim");
  const baseMml = base ? wrapMrow(renderChildren(base)) : "<mrow/>";
  const limMml = lim ? wrapMrow(renderChildren(lim)) : "<mrow/>";
  return `<munder>${baseMml}${limMml}</munder>`;
}
function renderLimUpp(el) {
  const base = findChildByLocalName(el, "e");
  const lim = findChildByLocalName(el, "lim");
  const baseMml = base ? wrapMrow(renderChildren(base)) : "<mrow/>";
  const limMml = lim ? wrapMrow(renderChildren(lim)) : "<mrow/>";
  return `<mover>${baseMml}${limMml}</mover>`;
}
function wrapMrow(body) {
  if (!body) {
    return "<mrow/>";
  }
  return `<mrow>${body}</mrow>`;
}
function extractText(el) {
  if (el.type === "text") {
    return textValue(el);
  }
  if (!el.elements) {
    return "";
  }
  let out = "";
  for (const child of el.elements) {
    if (child.type === "text") {
      out += textValue(child);
    } else {
      out += extractText(child);
    }
  }
  return out;
}
function textValue(el) {
  const v = el.text;
  if (typeof v === "string") {
    return v;
  }
  if (typeof v === "number" || typeof v === "boolean") {
    return String(v);
  }
  return "";
}
function getAttrValue(el, localAttr) {
  if (!el.attributes) {
    return;
  }
  for (const [k, v] of Object.entries(el.attributes)) {
    if (k === localAttr || k.endsWith(`:${localAttr}`)) {
      if (typeof v === "string") {
        return v;
      }
      if (v === undefined) {
        return;
      }
      return String(v);
    }
  }
  return;
}
export {
  ommlToMathml,
  projectMathLayout,
  sharedMathRunFontSize
};
