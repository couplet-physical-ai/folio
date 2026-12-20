// src/docx/server/templatePlan/emphasis.ts
import { wAttr, wChild, wChildren, wChildVal } from "./xml.js";
var TOGGLES = [
  "b",
  "bCs",
  "i",
  "iCs",
  "caps",
  "smallCaps",
  "strike",
  "dstrike",
  "vanish"
];
var NO_EMPHASIS = Object.freeze({
  b: false,
  bCs: false,
  i: false,
  iCs: false,
  caps: false,
  smallCaps: false,
  strike: false,
  dstrike: false,
  vanish: false,
  u: null,
  vertAlign: null,
  highlight: null,
  color: null,
  shd: null
});
var XOR_TOGGLES = new Set([
  "b",
  "bCs",
  "i",
  "iCs",
  "caps",
  "smallCaps",
  "strike",
  "vanish"
]);
var formattingToggle = (rPr, toggle) => {
  switch (toggle) {
    case "b":
      return rPr?.bold;
    case "bCs":
      return rPr?.boldCs;
    case "i":
      return rPr?.italic;
    case "iCs":
      return rPr?.italicCs;
    case "caps":
      return rPr?.allCaps;
    case "smallCaps":
      return rPr?.smallCaps;
    case "strike":
      return rPr?.strike;
    case "dstrike":
      return rPr?.doubleStrike;
    case "vanish":
      return rPr?.hidden;
    default:
      return toggle;
  }
};
var underlineOf = (value) => value === undefined || value === null || value === "none" ? null : value;
var vertAlignOf = (value) => value === "superscript" || value === "subscript" ? value : null;
var highlightOf = (value) => value === undefined || value === null || value === "none" ? null : value;
var HEX_COLOR = /^[0-9A-Fa-f]{6}$/u;
var colorOf = (value) => value !== undefined && value !== null && HEX_COLOR.test(value) ? value.toUpperCase() : null;
var withStyleTier = (base, rPr) => {
  if (rPr === undefined) {
    return base;
  }
  const next = { ...base };
  for (const toggle of TOGGLES) {
    const stated = formattingToggle(rPr, toggle);
    if (XOR_TOGGLES.has(toggle)) {
      if (stated === true) {
        next[toggle] = !base[toggle];
      }
    } else if (stated !== undefined) {
      next[toggle] = stated;
    }
  }
  if (rPr.underline !== undefined) {
    next.u = underlineOf(rPr.underline.style);
  }
  if (rPr.vertAlign !== undefined) {
    next.vertAlign = vertAlignOf(rPr.vertAlign);
  }
  if (rPr.highlight !== undefined) {
    next.highlight = highlightOf(rPr.highlight);
  }
  if (rPr.color !== undefined) {
    next.color = rPr.color.auto === true ? null : colorOf(rPr.color.rgb);
  }
  if (rPr.shading !== undefined) {
    next.shd = colorOf(rPr.shading.fill?.rgb);
  }
  return next;
};
var defaultsBaseline = (rPr) => withStyleTier(NO_EMPHASIS, rPr);
var paragraphBaseline = (style, defaults) => withStyleTier(defaults, style?.rPr);
var withCharacterStyle = (base, style) => withStyleTier(base, style?.rPr);
var OFF_VALUES = new Set(["0", "false", "off"]);
var readDirectEmphasis = (rPr) => {
  const override = {};
  if (!rPr) {
    return override;
  }
  for (const toggle of TOGGLES) {
    const stated = wChildren(rPr, toggle).at(-1);
    if (stated !== undefined) {
      override[toggle] = !OFF_VALUES.has(wAttr(stated, "val") ?? "");
    }
  }
  if (wChild(rPr, "u") !== null) {
    override.u = underlineOf(wChildVal(rPr, "u") ?? "single");
  }
  if (wChild(rPr, "vertAlign") !== null) {
    override.vertAlign = vertAlignOf(wChildVal(rPr, "vertAlign"));
  }
  if (wChild(rPr, "highlight") !== null) {
    override.highlight = highlightOf(wChildVal(rPr, "highlight"));
  }
  if (wChild(rPr, "color") !== null) {
    override.color = colorOf(wChildVal(rPr, "color"));
  }
  const shading = wChild(rPr, "shd");
  if (shading !== null) {
    override.shd = colorOf(wAttr(shading, "fill"));
  }
  return override;
};
var withOverride = (base, override) => ({ ...base, ...override });
var emphasisDeviation = (effective, baseline) => {
  const deviation = {};
  for (const toggle of TOGGLES) {
    if (effective[toggle] !== baseline[toggle]) {
      deviation[toggle] = effective[toggle];
    }
  }
  if (effective.u !== baseline.u) {
    deviation.u = effective.u;
  }
  if (effective.vertAlign !== baseline.vertAlign) {
    deviation.vertAlign = effective.vertAlign;
  }
  if (effective.highlight !== baseline.highlight) {
    deviation.highlight = effective.highlight;
  }
  if (effective.color !== baseline.color) {
    deviation.color = effective.color;
  }
  if (effective.shd !== baseline.shd) {
    deviation.shd = effective.shd;
  }
  return deviation;
};
var SIGNATURE_SEPARATOR = ";";
var emphasisSignature = (override) => {
  const parts = [];
  for (const toggle of TOGGLES) {
    const stated = override[toggle];
    if (stated !== undefined) {
      parts.push(`${toggle}=${stated ? "1" : "0"}`);
    }
  }
  if (override.highlight !== undefined) {
    parts.push(`highlight=${override.highlight ?? "none"}`);
  }
  if (override.u !== undefined) {
    parts.push(`u=${override.u ?? "none"}`);
  }
  if (override.vertAlign !== undefined) {
    parts.push(`vertAlign=${override.vertAlign ?? "baseline"}`);
  }
  if (override.color !== undefined) {
    parts.push(`color=${override.color ?? "auto"}`);
  }
  if (override.shd !== undefined) {
    parts.push(`shd=${override.shd ?? "auto"}`);
  }
  return parts.join(SIGNATURE_SEPARATOR);
};
var signatureHighlight = (signature) => {
  const part = signature.split(SIGNATURE_SEPARATOR).find((entry) => entry.startsWith("highlight="));
  const color = part?.slice("highlight=".length);
  return color === undefined || color === "none" ? null : color;
};
var signatureWithoutHighlight = (signature) => signature.split(SIGNATURE_SEPARATOR).filter((entry) => entry !== "" && !entry.startsWith("highlight=")).join(SIGNATURE_SEPARATOR);
var signatureHasEmphasis = (signature) => signature.split(SIGNATURE_SEPARATOR).some((entry) => entry !== "" && !entry.startsWith("highlight="));
var withSignatureHighlight = (signature, color) => {
  const parts = signature.split(SIGNATURE_SEPARATOR).filter((entry) => entry !== "" && !entry.startsWith("highlight="));
  const toggles = parts.filter((entry) => !/^(?:u|vertAlign|color|shd)=/u.test(entry));
  const rest = parts.filter((entry) => /^(?:u|vertAlign|color|shd)=/u.test(entry));
  return [...toggles, `highlight=${color}`, ...rest].join(SIGNATURE_SEPARATOR);
};
var onOff = (prefix, name, value) => value ? `<${prefix}:${name}/>` : `<${prefix}:${name} ${prefix}:val="0"/>`;
var runPropertiesXml = ({
  prefix,
  signature,
  rStyle,
  escapeAttribute
}) => {
  const stated = new Map(signature.split(SIGNATURE_SEPARATOR).filter((entry) => entry !== "").map((entry) => {
    const equals = entry.indexOf("=");
    return [entry.slice(0, equals), entry.slice(equals + 1)];
  }));
  const out = [];
  if (rStyle) {
    out.push(`<${prefix}:rStyle ${prefix}:val="${escapeAttribute(rStyle)}"/>`);
  }
  for (const name of TOGGLES) {
    const value = stated.get(name);
    if (value !== undefined) {
      out.push(onOff(prefix, name, value === "1"));
    }
  }
  const color = stated.get("color");
  if (color !== undefined) {
    out.push(`<${prefix}:color ${prefix}:val="${escapeAttribute(color)}"/>`);
  }
  for (const name of ["highlight", "u"]) {
    const value = stated.get(name);
    if (value !== undefined) {
      out.push(`<${prefix}:${name} ${prefix}:val="${escapeAttribute(value)}"/>`);
    }
  }
  const shd = stated.get("shd");
  if (shd !== undefined) {
    out.push(shd === "auto" ? `<${prefix}:shd ${prefix}:val="clear" ${prefix}:color="auto" ${prefix}:fill="auto"/>` : `<${prefix}:shd ${prefix}:val="clear" ${prefix}:color="auto" ${prefix}:fill="${escapeAttribute(shd)}"/>`);
  }
  const vertAlign = stated.get("vertAlign");
  if (vertAlign !== undefined) {
    out.push(`<${prefix}:vertAlign ${prefix}:val="${escapeAttribute(vertAlign)}"/>`);
  }
  return out.length === 0 ? "" : `<${prefix}:rPr>${out.join("")}</${prefix}:rPr>`;
};
export {
  NO_EMPHASIS,
  defaultsBaseline,
  emphasisDeviation,
  emphasisSignature,
  paragraphBaseline,
  readDirectEmphasis,
  runPropertiesXml,
  signatureHasEmphasis,
  signatureHighlight,
  signatureWithoutHighlight,
  withCharacterStyle,
  withOverride,
  withSignatureHighlight
};
