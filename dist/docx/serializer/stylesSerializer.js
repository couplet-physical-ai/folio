// src/docx/serializer/stylesSerializer.ts
import { escapeXmlAttribute, pushOnOffElement } from "@stll/docx-core";
import { serializeParagraphFormatting } from "./paragraphSerializer.js";
import { serializePartElement } from "./partNamespaces.js";
import {
  serializeTableCellFormatting,
  serializeTableFormatting,
  serializeTableRowFormatting
} from "./tableSerializer.js";
import { serializeTextFormatting } from "./textFormattingSerializer.js";
var serializeStylesXml = (definitions) => {
  const docDefaults = serializeDocumentDefaults(definitions);
  const latentStyles = serializeLatentStyles(definitions);
  const styles = definitions.styles.map((style) => serializeStyle(style)).join("");
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
` + serializePartElement({
    partPath: "word/styles.xml",
    rootName: "w:styles",
    baselinePrefixes: ["w"],
    sourceBindings: undefined,
    body: `${docDefaults}${latentStyles}${styles}`
  });
};
var serializeDocumentDefaults = (definitions) => {
  const rPr = serializeTextFormatting(definitions.docDefaults?.rPr);
  const rPrDefault = rPr === "" ? "<w:rPrDefault/>" : `<w:rPrDefault>${rPr}</w:rPrDefault>`;
  const pPr = serializeParagraphFormatting(definitions.docDefaults?.pPr) || "<w:pPr/>";
  return `<w:docDefaults>${rPrDefault}<w:pPrDefault>${pPr}</w:pPrDefault></w:docDefaults>`;
};
var serializeStyleParagraphFormatting = ({ pPr }) => {
  const overrides = pPr?.numberingStyleIndentOverrides;
  if (!pPr || !overrides) {
    return serializeParagraphFormatting(pPr);
  }
  const authored = { ...pPr };
  if (!overrides.left)
    delete authored.indentLeft;
  if (!overrides.firstLine) {
    delete authored.indentFirstLine;
    delete authored.hangingIndent;
  }
  return serializeParagraphFormatting(authored);
};
var latentStylesAttributes = (latent) => {
  const attrs = [];
  pushBooleanAttr(attrs, "w:defLockedState", latent.defLockedState);
  if (latent.defUIPriority !== undefined) {
    attrs.push(`w:defUIPriority="${latent.defUIPriority}"`);
  }
  pushBooleanAttr(attrs, "w:defSemiHidden", latent.defSemiHidden);
  pushBooleanAttr(attrs, "w:defUnhideWhenUsed", latent.defUnhideWhenUsed);
  pushBooleanAttr(attrs, "w:defQFormat", latent.defQFormat);
  return attrs;
};
var serializeLatentStyles = (definitions) => {
  const latent = definitions.latentStyles;
  if (!latent) {
    return "";
  }
  const attrs = latentStylesAttributes(latent);
  return `<w:latentStyles${attrs.length > 0 ? ` ${attrs.join(" ")}` : ""}/>`;
};
var serializeLatentStylesAround = (latent, exceptions) => {
  const attrs = latentStylesAttributes(latent);
  if (latent.count !== undefined)
    attrs.push(`w:count="${latent.count}"`);
  const open = `<w:latentStyles${attrs.length > 0 ? ` ${attrs.join(" ")}` : ""}`;
  return exceptions === "" ? `${open}/>` : `${open}>${exceptions}</w:latentStyles>`;
};
var STYLE_CHILD_ORDER = [
  "name",
  "aliases",
  "basedOn",
  "next",
  "link",
  "autoRedefine",
  "hidden",
  "uiPriority",
  "semiHidden",
  "unhideWhenUsed",
  "qFormat",
  "locked",
  "personal",
  "personalCompose",
  "personalReply",
  "rsid",
  "pPr",
  "rPr",
  "tblPr",
  "trPr",
  "tcPr",
  "tblStylePr"
];
var MODELED_STYLE_CHILDREN = new Set([
  "name",
  "basedOn",
  "next",
  "link",
  "uiPriority",
  "hidden",
  "semiHidden",
  "unhideWhenUsed",
  "qFormat",
  "personal",
  "pPr",
  "rPr",
  "tblPr",
  "trPr",
  "tcPr",
  "tblStylePr"
]);
var MODELED_STYLE_ATTRIBUTES = new Set([
  "type",
  "styleId",
  "default"
]);
var styleChildRank = (localName) => {
  const rank = STYLE_CHILD_ORDER.indexOf(localName);
  return rank < 0 ? STYLE_CHILD_ORDER.length : rank;
};
var serializeStyle = (style, source) => {
  const attrs = [
    `w:type="${style.type}"`,
    `w:styleId="${escapeXmlAttribute(style.styleId)}"`
  ];
  if (style.default) {
    attrs.push('w:default="1"');
  }
  const named = [];
  const push = (localName, xml) => {
    if (xml !== "")
      named.push({ localName, xml });
  };
  push("name", `<w:name w:val="${escapeXmlAttribute(style.name ?? style.styleId)}"/>`);
  if (style.basedOn) {
    push("basedOn", `<w:basedOn w:val="${escapeXmlAttribute(style.basedOn)}"/>`);
  }
  if (style.next) {
    push("next", `<w:next w:val="${escapeXmlAttribute(style.next)}"/>`);
  }
  if (style.link) {
    push("link", `<w:link w:val="${escapeXmlAttribute(style.link)}"/>`);
  }
  if (style.uiPriority !== undefined) {
    push("uiPriority", `<w:uiPriority w:val="${style.uiPriority}"/>`);
  }
  for (const name of [
    "hidden",
    "semiHidden",
    "unhideWhenUsed",
    "qFormat",
    "personal"
  ]) {
    const parts = [];
    pushOnOffElement(parts, style[name], name);
    push(name, parts.join(""));
  }
  push("pPr", serializeStyleParagraphFormatting(style));
  push("rPr", serializeTextFormatting(style.rPr));
  push("tblPr", serializeTableFormatting(style.tblPr));
  push("trPr", serializeTableRowFormatting(style.trPr));
  push("tcPr", serializeTableCellFormatting(style.tcPr));
  for (const conditional of style.tblStylePr ?? []) {
    push("tblStylePr", `<w:tblStylePr w:type="${conditional.type}">${serializeParagraphFormatting(conditional.pPr)}${serializeTextFormatting(conditional.rPr)}${serializeTableFormatting(conditional.tblPr)}${serializeTableRowFormatting(conditional.trPr)}${serializeTableCellFormatting(conditional.tcPr)}</w:tblStylePr>`);
  }
  for (const child of source?.children ?? []) {
    const rank = styleChildRank(child.localName);
    const at = named.findIndex((written) => styleChildRank(written.localName) > rank);
    named.splice(at < 0 ? named.length : at, 0, child);
  }
  attrs.push(...source?.attributes ?? []);
  const children = named.map(({ xml }) => xml).join("");
  return `<w:style ${attrs.join(" ")}>${children}</w:style>`;
};
var pushBooleanAttr = (attrs, name, value) => {
  if (value !== undefined) {
    attrs.push(`${name}="${value ? 1 : 0}"`);
  }
};
export {
  MODELED_STYLE_ATTRIBUTES,
  MODELED_STYLE_CHILDREN,
  serializeDocumentDefaults,
  serializeLatentStylesAround,
  serializeStyle,
  serializeStylesXml
};
