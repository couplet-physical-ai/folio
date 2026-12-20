// src/docx/settingsParser.ts
import { DEFAULT_TAB_STOP_TWIPS } from "@stll/docx-core/model";
import { parseEndnoteProperties } from "./notePropertiesParser.js";
import {
  findChild,
  findChildByNamespaceUri,
  findChildren,
  findChildrenByNamespaceUri,
  getAttribute,
  getAttributeByNamespaceUri,
  parseBooleanElement,
  parseOnOffValue,
  parseXmlDocument,
  WORDPROCESSINGML_NAMESPACE_URIS
} from "./xmlParser.js";
import { DEFAULT_TAB_STOP_TWIPS as DEFAULT_TAB_STOP_TWIPS2 } from "@stll/docx-core/model";
var MAX_TAB_STOP_TWIPS = 31680;
var MAX_HYPHENATION_ZONE_TWIPS = 31680;
var MAX_CONSECUTIVE_HYPHEN_LIMIT = 255;
var MIN_TAB_STOP_TWIPS = 120;
var MAX_KINSOKU_CHARACTERS_LENGTH = 128;
function parseSettings(xml) {
  const root = xml ? parseXmlDocument(xml) : null;
  const settings = {
    defaultTabStop: parseDefaultTabStop(root)
  };
  const protection = findChildByNamespaceUri(root, WORDPROCESSINGML_NAMESPACE_URIS, "documentProtection");
  const protectionAttribute = (name) => getAttributeByNamespaceUri(protection, WORDPROCESSINGML_NAMESPACE_URIS, name);
  const protectionEdit = parseDocumentProtectionEdit(protectionAttribute("edit"));
  const protectionEnforcement = parseOnOffValue(protectionAttribute("enforcement"));
  if (protection !== null && (protectionEdit !== undefined || protectionEnforcement)) {
    settings.documentProtection = {
      ...protectionEdit !== undefined ? { edit: protectionEdit } : {},
      ...protectionEnforcement ? { enforcement: true } : {}
    };
  }
  if (protectionEdit === "trackedChanges" && protectionEnforcement) {
    settings.enforcedReview = "trackedChanges";
  }
  const wordprocessingFlag = (localName) => {
    const element = findChildByNamespaceUri(root, WORDPROCESSINGML_NAMESPACE_URIS, localName);
    return element === null ? undefined : parseBooleanElement(element);
  };
  const evenAndOddHeaders = wordprocessingFlag("evenAndOddHeaders");
  if (evenAndOddHeaders !== undefined) {
    settings.evenAndOddHeaders = evenAndOddHeaders;
  }
  const mirrorMargins = wordprocessingFlag("mirrorMargins");
  if (mirrorMargins !== undefined) {
    settings.mirrorMargins = mirrorMargins;
  }
  const gutterAtTop = wordprocessingFlag("gutterAtTop");
  if (gutterAtTop !== undefined) {
    settings.gutterAtTop = gutterAtTop;
  }
  const updateFields = wordprocessingFlag("updateFields");
  if (updateFields !== undefined) {
    settings.updateFields = updateFields;
  }
  const themeFontLangEl = root ? findChild(root, "w", "themeFontLang") : null;
  const eastAsiaLang = themeFontLangEl ? getAttribute(themeFontLangEl, "w", "eastAsia") || undefined : undefined;
  const bidiLang = themeFontLangEl ? getAttribute(themeFontLangEl, "w", "bidi") || undefined : undefined;
  if (eastAsiaLang || bidiLang) {
    settings.themeFontLang = {
      ...eastAsiaLang ? { eastAsia: eastAsiaLang } : {},
      ...bidiLang ? { bidi: bidiLang } : {}
    };
  }
  const autoHyphenation = parseOnOffSetting(root, "autoHyphenation");
  if (autoHyphenation !== undefined) {
    settings.autoHyphenation = autoHyphenation;
  }
  const doNotHyphenateCaps = parseOnOffSetting(root, "doNotHyphenateCaps");
  if (doNotHyphenateCaps !== undefined) {
    settings.doNotHyphenateCaps = doNotHyphenateCaps;
  }
  const consecutiveHyphenLimit = parseIntegerSetting(root, "consecutiveHyphenLimit", MAX_CONSECUTIVE_HYPHEN_LIMIT);
  if (consecutiveHyphenLimit !== undefined) {
    settings.consecutiveHyphenLimit = consecutiveHyphenLimit;
  }
  const hyphenationZoneTwips = parseIntegerSetting(root, "hyphenationZone", MAX_HYPHENATION_ZONE_TWIPS);
  if (hyphenationZoneTwips !== undefined) {
    settings.hyphenationZoneTwips = hyphenationZoneTwips;
  }
  const noLineBreaksBefore = parseKinsokuOverride(root, "noLineBreaksBefore");
  const noLineBreaksAfter = parseKinsokuOverride(root, "noLineBreaksAfter");
  const compat = root ? findChild(root, "w", "compat") : null;
  const compatibilityMode = parseCompatibilityMode(compat);
  if (compatibilityMode !== undefined) {
    settings.compatibilityMode = compatibilityMode;
  }
  const noColumnBalance = compat ? findChildByNamespaceUri(compat, WORDPROCESSINGML_NAMESPACE_URIS, "noColumnBalance") : null;
  if (noColumnBalance !== null) {
    settings.noColumnBalance = parseBooleanElement(noColumnBalance);
  }
  const splitPageBreakAndParagraphMark = compat ? findChild(compat, "w", "splitPgBreakAndParaMark") : null;
  if (splitPageBreakAndParagraphMark && parseBooleanElement(splitPageBreakAndParagraphMark)) {
    settings.splitPageBreakAndParagraphMark = true;
  }
  const wordprocessingCompat = root ? findChildByNamespaceUri(root, WORDPROCESSINGML_NAMESPACE_URIS, "compat") : null;
  const adjustLineHeightInTable = wordprocessingCompat ? findChildByNamespaceUri(wordprocessingCompat, WORDPROCESSINGML_NAMESPACE_URIS, "adjustLineHeightInTable") : null;
  if (adjustLineHeightInTable && parseBooleanElement(adjustLineHeightInTable)) {
    settings.adjustLineHeightInTable = true;
  }
  const doNotUseIndentAsNumberingTabStop = wordprocessingCompat ? findChildByNamespaceUri(wordprocessingCompat, WORDPROCESSINGML_NAMESPACE_URIS, "doNotUseIndentAsNumberingTabStop") : null;
  if (doNotUseIndentAsNumberingTabStop && parseBooleanElement(doNotUseIndentAsNumberingTabStop)) {
    settings.doNotUseIndentAsNumberingTabStop = true;
  }
  const doNotUseHTMLParagraphAutoSpacing = wordprocessingCompat ? findChildByNamespaceUri(wordprocessingCompat, WORDPROCESSINGML_NAMESPACE_URIS, "doNotUseHTMLParagraphAutoSpacing") : null;
  if (doNotUseHTMLParagraphAutoSpacing && parseBooleanElement(doNotUseHTMLParagraphAutoSpacing)) {
    settings.doNotUseHTMLParagraphAutoSpacing = true;
  }
  const applyBreakingRules = compat ? findChild(compat, "w", "applyBreakingRules") : null;
  const useLegacyEthiopicAmharicRules = applyBreakingRules !== null && parseBooleanElement(applyBreakingRules);
  if (noLineBreaksBefore || noLineBreaksAfter || useLegacyEthiopicAmharicRules) {
    settings.lineBreakRules = {
      ...noLineBreaksBefore ? { noLineBreaksBefore } : {},
      ...noLineBreaksAfter ? { noLineBreaksAfter } : {},
      ...useLegacyEthiopicAmharicRules ? { useLegacyEthiopicAmharicRules: true } : {}
    };
  }
  const endnotePr = root ? findChild(root, "w", "endnotePr") : null;
  if (endnotePr) {
    const endnoteProperties = parseEndnoteProperties(endnotePr);
    if (Object.keys(endnoteProperties).length > 0) {
      settings.endnotePr = endnoteProperties;
    }
  }
  const docVarsElement = findChildByNamespaceUri(root, WORDPROCESSINGML_NAMESPACE_URIS, "docVars");
  if (docVarsElement !== null) {
    const docVars = new Map;
    for (const entry of findChildrenByNamespaceUri(docVarsElement, WORDPROCESSINGML_NAMESPACE_URIS, "docVar")) {
      const name = getAttributeByNamespaceUri(entry, WORDPROCESSINGML_NAMESPACE_URIS, "name");
      if (!name)
        continue;
      const val = getAttributeByNamespaceUri(entry, WORDPROCESSINGML_NAMESPACE_URIS, "val") ?? "";
      docVars.set(name, val);
    }
    if (docVars.size > 0) {
      settings.docVars = Object.fromEntries(docVars);
    }
  }
  return settings;
}
var PROTECTION_EDITS = new Set([
  "none",
  "readOnly",
  "comments",
  "trackedChanges",
  "forms"
]);
function parseDocumentProtectionEdit(value) {
  if (!value)
    return;
  for (const allowed of PROTECTION_EDITS) {
    if (allowed === value)
      return allowed;
  }
  return;
}
function parseCompatibilityMode(compat) {
  if (!compat) {
    return;
  }
  const setting = findChildren(compat, "w", "compatSetting").find((candidate) => getAttribute(candidate, "w", "name") === "compatibilityMode");
  const raw = setting ? getAttribute(setting, "w", "val") : null;
  if (raw === null || !/^\d+$/u.test(raw)) {
    return;
  }
  const parsed = Number.parseInt(raw, 10);
  return Number.isSafeInteger(parsed) ? parsed : undefined;
}
function parseOnOffSetting(root, name) {
  if (!root) {
    return;
  }
  const element = findChild(root, "w", name);
  return element ? parseBooleanElement(element) : undefined;
}
function parseIntegerSetting(root, name, maximum) {
  if (!root) {
    return;
  }
  const element = findChild(root, "w", name);
  const raw = element ? getAttribute(element, "w", "val") : null;
  if (raw === null || !/^\d+$/u.test(raw)) {
    return;
  }
  const parsed = Number.parseInt(raw, 10);
  return Number.isSafeInteger(parsed) && parsed <= maximum ? parsed : undefined;
}
function parseKinsokuOverride(root, name) {
  if (!root) {
    return;
  }
  const element = findChild(root, "w", name);
  const characters = element ? getAttribute(element, "w", "val") : null;
  if (!characters) {
    return;
  }
  const language = getAttribute(element, "w", "lang") || undefined;
  return {
    characters: Array.from(characters).slice(0, MAX_KINSOKU_CHARACTERS_LENGTH).join(""),
    ...language ? { language } : {}
  };
}
function parseDefaultTabStop(root) {
  if (!root) {
    return DEFAULT_TAB_STOP_TWIPS;
  }
  const el = findChild(root, "w", "defaultTabStop");
  if (!el) {
    return DEFAULT_TAB_STOP_TWIPS;
  }
  const raw = getAttribute(el, "w", "val");
  if (raw === null) {
    return DEFAULT_TAB_STOP_TWIPS;
  }
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed) || parsed < MIN_TAB_STOP_TWIPS || parsed > MAX_TAB_STOP_TWIPS) {
    return DEFAULT_TAB_STOP_TWIPS;
  }
  return parsed;
}
export {
  DEFAULT_TAB_STOP_TWIPS2 as DEFAULT_TAB_STOP_TWIPS,
  parseSettings
};
