// src/docx/serializer/settingsSerializer.ts
import { escapeXmlAttribute, serializeOnOffElement } from "@stll/docx-core";
import { serializePartElement } from "./partNamespaces.js";
import { intAttr } from "./xmlUtils.js";
var COMPAT_SETTING_URI = "http://schemas.microsoft.com/office/word";
var MODERN_COMPAT_SETTINGS = [
  "enableOpenTypeFeatures",
  "doNotFlipMirrorIndents"
];
var FIRST_MODERN_COMPATIBILITY_MODE = 15;
var compatSettingXml = (name, val) => `<w:compatSetting w:name="${name}" w:uri="${COMPAT_SETTING_URI}" w:val="${intAttr(val)}"/>`;
var serializeCompat = (settings) => {
  const compatSettings = [];
  const compatibilityMode = settings.compatibilityMode;
  if (compatibilityMode !== undefined) {
    compatSettings.push(compatSettingXml("compatibilityMode", compatibilityMode));
  }
  if (compatibilityMode !== undefined && compatibilityMode >= FIRST_MODERN_COMPATIBILITY_MODE) {
    for (const name of MODERN_COMPAT_SETTINGS) {
      compatSettings.push(compatSettingXml(name, 1));
    }
  }
  const noColumnBalance = serializeOnOffElement(settings.noColumnBalance, "noColumnBalance");
  if (compatSettings.length === 0 && noColumnBalance === "") {
    return "";
  }
  return `<w:compat>${[...compatSettings, noColumnBalance].join("")}</w:compat>`;
};
var serializeDocumentProtection = (settings) => {
  if (settings.documentProtection !== undefined) {
    const attrs = [];
    if (settings.documentProtection.edit !== undefined) {
      attrs.push(`w:edit="${escapeXmlAttribute(settings.documentProtection.edit)}"`);
    }
    if (settings.documentProtection.enforcement) {
      attrs.push('w:enforcement="1"');
    }
    if (attrs.length > 0) {
      return `<w:documentProtection ${attrs.join(" ")}/>`;
    }
  }
  return settings.enforcedReview === "trackedChanges" ? '<w:documentProtection w:edit="trackedChanges" w:enforcement="1"/>' : "";
};
var serializeDocVars = (settings) => {
  const entries = settings.docVars ? Object.entries(settings.docVars) : [];
  if (entries.length === 0)
    return "";
  const items = entries.map(([name, val]) => `<w:docVar w:name="${escapeXmlAttribute(name)}" w:val="${escapeXmlAttribute(val)}"/>`).join("");
  return `<w:docVars>${items}</w:docVars>`;
};
var serializeSettingsXml = (settings) => {
  const parts = [
    serializeDocumentProtection(settings),
    `<w:defaultTabStop w:val="${intAttr(settings.defaultTabStop)}"/>`,
    serializeOnOffElement(settings.evenAndOddHeaders, "evenAndOddHeaders"),
    serializeOnOffElement(settings.updateFields, "updateFields"),
    serializeCompat(settings),
    serializeDocVars(settings)
  ];
  if (settings.themeFontLang) {
    const attrs = [];
    if (settings.themeFontLang.eastAsia) {
      attrs.push(`w:eastAsia="${escapeXmlAttribute(settings.themeFontLang.eastAsia)}"`);
    }
    if (settings.themeFontLang.bidi) {
      attrs.push(`w:bidi="${escapeXmlAttribute(settings.themeFontLang.bidi)}"`);
    }
    if (attrs.length > 0) {
      parts.push(`<w:themeFontLang ${attrs.join(" ")}/>`);
    }
  }
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
` + serializePartElement({
    partPath: "word/settings.xml",
    rootName: "w:settings",
    baselinePrefixes: ["w"],
    sourceBindings: undefined,
    body: parts.join("")
  });
};
export {
  serializeSettingsXml
};
