// src/layout-engine/measure/effectiveLineBreakPolicy.ts
import { isCjkFont } from "../../utils/fontResolver.js";
import { hasCjk } from "../../utils/scriptSegments.js";
var DEFAULT_HYPHENATION_ZONE_TWIPS = 360;
var resolveEffectiveLineBreakPolicy = ({
  attrs,
  run
}) => {
  const locale = resolveRunLocale(run);
  const rules = attrs?.lineBreakRules;
  const before = rules?.noLineBreaksBefore;
  const after = rules?.noLineBreaksAfter;
  const automaticHyphenation = attrs?.automaticHyphenation;
  const provider = {
    ...locale ? { locale } : {},
    ...attrs?.kinsoku !== undefined ? { kinsoku: attrs.kinsoku } : {},
    ...before && languageMatches(before.language, locale) ? { noLineBreaksBefore: toCodePointSet(before.characters) } : {},
    ...after && languageMatches(after.language, locale) ? { noLineBreaksAfter: toCodePointSet(after.characters) } : {},
    ...rules?.useLegacyEthiopicAmharicRules ? { useLegacyEthiopicAmharicRules: true } : {},
    ...automaticHyphenation?.doNotHyphenateCaps !== undefined ? { doNotHyphenateCaps: automaticHyphenation.doNotHyphenateCaps } : {},
    ...run.allCaps === true ? { renderedAllCaps: true } : {}
  };
  return {
    provider,
    hangingPunctuation: attrs?.alignment === "justify" && attrs.overflowPunctuation !== false && attrs.defaultEastAsiaFontFamily !== undefined && isCjkFont(attrs.defaultEastAsiaFontFamily),
    automaticHyphenation: resolveAutomaticHyphenation(attrs)
  };
};
var lineBreakPolicyCacheParts = (attrs) => {
  const parts = [];
  if (attrs.defaultEastAsiaFontFamily !== undefined) {
    parts.push(`default-east-asia-font:${attrs.defaultEastAsiaFontFamily}`);
  }
  if (attrs.kinsoku !== undefined) {
    parts.push(`kinsoku:${attrs.kinsoku}`);
  }
  if (attrs.overflowPunctuation !== undefined) {
    parts.push(`overflow-punct:${attrs.overflowPunctuation}`);
  }
  if (attrs.suppressAutoHyphens !== undefined) {
    parts.push(`suppress-auto-hyphens:${attrs.suppressAutoHyphens}`);
  }
  const automaticHyphenation = attrs.automaticHyphenation;
  if (automaticHyphenation) {
    parts.push(`auto-hyphens:${automaticHyphenation.doNotHyphenateCaps}|${automaticHyphenation.consecutiveLineLimit}|${automaticHyphenation.hyphenationZoneTwips}`);
  }
  const rules = attrs.lineBreakRules;
  if (rules) {
    parts.push(`line-break-rules:${rules.noLineBreaksBefore?.language}|${rules.noLineBreaksBefore?.characters}|${rules.noLineBreaksAfter?.language}|${rules.noLineBreaksAfter?.characters}|${rules.useLegacyEthiopicAmharicRules}|${rules.noBreakSpaceJoinsSpaces}`);
  }
  return parts;
};
var resolveAutomaticHyphenation = (attrs) => {
  const automaticHyphenation = attrs?.automaticHyphenation;
  if (automaticHyphenation?.enabled !== true || attrs?.suppressAutoHyphens === true) {
    return { type: "disabled" };
  }
  return {
    type: "enabled",
    consecutiveLineLimit: automaticHyphenation.consecutiveLineLimit ?? 0,
    hyphenationZoneTwips: automaticHyphenation.hyphenationZoneTwips ?? DEFAULT_HYPHENATION_ZONE_TWIPS
  };
};
var resolveRunLocale = (run) => {
  const language = run.language;
  if (hasCjk(run.text)) {
    return language?.eastAsia ?? language?.val;
  }
  if (run.rtl) {
    return language?.bidi ?? language?.val;
  }
  return language?.val;
};
var languageMatches = (ruleLanguage, locale) => {
  if (!ruleLanguage) {
    return true;
  }
  if (!locale) {
    return false;
  }
  const rule = ruleLanguage.toLowerCase();
  const active = locale.toLowerCase();
  return active === rule || active.startsWith(`${rule}-`) || rule.startsWith(`${active}-`);
};
var toCodePointSet = (characters) => new Set(Array.from(characters));
export {
  lineBreakPolicyCacheParts,
  resolveEffectiveLineBreakPolicy
};
