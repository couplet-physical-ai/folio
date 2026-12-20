// src/layout-engine/measure/lineBreakProvider.ts
import {
  getHyphenationDictionaryGeneration,
  hyphenationDictionaryFor,
  hyphenatorOrRequest
} from "./hyphenationDictionaries.js";
var SEGMENTER_CACHE_LIMIT = 16;
var LINE_BREAK_LOCALE_CACHE_LIMIT = 16;
var DEFAULT_SEGMENTER_KEY = "";
var SOFT_HYPHEN = "­";
var ZERO_WIDTH_SPACE = "​";
var NEXT_LINE = "";
var FIRST_COMBINING_MARK_CODE_POINT = 768;
var COMBINING_MARK = /^\p{Mark}$/u;
var LETTER = /^\p{Letter}$/u;
var MAX_HYPHENATION_WORD_LENGTH = 256;
var wordSegmenters = new Map;
var graphemeSegmenters = new Map;
var eastAsianLineBreakLocales = new Map;
var segmenterLocale = (locale) => {
  const language = locale?.trim().replaceAll("_", "-").split("-").at(0);
  return language && /^[a-z]{2,3}$/iu.test(language) ? language.toLowerCase() : undefined;
};
var DICTIONARY_BREAK_SCRIPT = /[\p{Script=Thai}\p{Script=Lao}\p{Script=Khmer}\p{Script=Myanmar}]/u;
var CJK_SCRIPT = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u;
var WORD_HANGING_PUNCTUATION_LANGUAGES = new Set([
  "cmn",
  "ii",
  "ja",
  "ko",
  "zh"
]);
var EAST_ASIAN_LINE_BREAK_SCRIPTS = new Set([
  "Hans",
  "Hant",
  "Jpan",
  "Kore",
  "Yiii"
]);
var SIMPLE_BREAK_TEXT = /^[\p{Script=Latin}\p{Script=Cyrillic}\p{Script=Greek}\p{Number}\p{Punctuation}\p{White_Space}]*$/u;
var BREAK_AFTER_CHARACTER = new Set([
  "-",
  "֊",
  "־",
  "᐀",
  "᠆",
  "‐",
  "⸗",
  "⹀",
  "゠",
  "﹣",
  "－",
  ZERO_WIDTH_SPACE,
  "­"
]);
var isGlueCodeUnit = (code) => code >= 160 && (code === 160 || code === 8199 || code === 8209 || code === 8239 || code === 8288 || code === 65279);
var isWordJoinerCodeUnit = (code) => code === 8288 || code === 65279;
var isBreakingWhitespace = (character) => /\s/u.test(character) && !isGlueCodeUnit(character.charCodeAt(0));
var isNonBreakingGlue = (character) => character?.length === 1 && isGlueCodeUnit(character.charCodeAt(0));
var gluePermitsBreakBefore = (previous, next) => {
  if (!isNonBreakingGlue(next)) {
    return true;
  }
  if (isWordJoinerCodeUnit(next?.charCodeAt(0) ?? 0) || previous === undefined) {
    return false;
  }
  return isBreakingWhitespace(previous) || BREAK_AFTER_CHARACTER.has(previous);
};
var unicodeLineBoundaryPermitsBreak = ({
  previous,
  next
}) => {
  if (next === ZERO_WIDTH_SPACE) {
    return false;
  }
  if ((previous === "្" || previous === "္") && next !== undefined && LETTER.test(next)) {
    return false;
  }
  if (next !== undefined && next.charCodeAt(0) >= FIRST_COMBINING_MARK_CODE_POINT && COMBINING_MARK.test(next) && previous !== undefined && previous !== ZERO_WIDTH_SPACE && previous !== NEXT_LINE && !BREAK_AFTER_CHARACTER.has(previous) && !isBreakingWhitespace(previous)) {
    return false;
  }
  return true;
};
var DEFAULT_PROHIBITED_LINE_START = new Set([
  "!",
  "%",
  ")",
  ",",
  ".",
  ":",
  ";",
  "?",
  "]",
  "}",
  "、",
  "。",
  "〉",
  "》",
  "」",
  "』",
  "】",
  "〕",
  "）",
  "］",
  "｝",
  "，",
  "．",
  "：",
  "；",
  "！",
  "％",
  "？",
  "…",
  "’",
  "”"
]);
var DEFAULT_PROHIBITED_LINE_END = new Set([
  "$",
  "(",
  "[",
  "{",
  "£",
  "¥",
  "〈",
  "《",
  "「",
  "『",
  "【",
  "〔",
  "（",
  "［",
  "｛",
  "‘",
  "“"
]);
var getSegmenter = (cache, granularity, locale) => {
  const normalizedLocale = segmenterLocale(locale);
  const key = normalizedLocale ?? DEFAULT_SEGMENTER_KEY;
  const cached = cache.get(key);
  if (cached) {
    return cached;
  }
  const segmenter = new Intl.Segmenter(normalizedLocale, { granularity });
  if (cache.size >= SEGMENTER_CACHE_LIMIT) {
    const oldestKey = cache.keys().next().value;
    if (typeof oldestKey === "string") {
      cache.delete(oldestKey);
    }
  }
  cache.set(key, segmenter);
  return segmenter;
};
var dictionaryWordBreaks = (text, locale) => {
  if (!DICTIONARY_BREAK_SCRIPT.test(text))
    return [];
  const breaks = [];
  let previousWord;
  for (const segment of getSegmenter(wordSegmenters, "word", locale).segment(text)) {
    if (!segment.isWordLike) {
      previousWord = undefined;
      continue;
    }
    if (previousWord !== undefined && (DICTIONARY_BREAK_SCRIPT.test(previousWord) || DICTIONARY_BREAK_SCRIPT.test(segment.segment))) {
      breaks.push(segment.index);
    }
    previousWord = segment.segment;
  }
  return breaks;
};
var firstCodePoint = (text, index) => {
  if (index >= text.length) {
    return;
  }
  return String.fromCodePoint(text.codePointAt(index) ?? 0);
};
var previousCodePoint = (text, index) => {
  if (index <= 0) {
    return;
  }
  const trailing = text.charCodeAt(index - 1);
  if (trailing >= 56320 && trailing <= 57343 && index >= 2) {
    return text.slice(index - 2, index);
  }
  return text[index - 1];
};
var isProhibitedLineStart = (character, policy) => character !== undefined && policy?.kinsoku !== false && (policy?.noLineBreaksBefore !== undefined ? policy.noLineBreaksBefore.has(character) : DEFAULT_PROHIBITED_LINE_START.has(character));
var isProhibitedLineEnd = (character, policy) => character !== undefined && policy?.kinsoku !== false && (policy?.noLineBreaksAfter !== undefined ? policy.noLineBreaksAfter.has(character) : DEFAULT_PROHIBITED_LINE_END.has(character));
var isCjkLineBreakParticipant = (character, policy) => character !== undefined && (CJK_SCRIPT.test(character) || policy?.kinsoku !== false && (DEFAULT_PROHIBITED_LINE_START.has(character) || DEFAULT_PROHIBITED_LINE_END.has(character) || policy?.noLineBreaksBefore?.has(character) === true || policy?.noLineBreaksAfter?.has(character) === true));
var isLegacyEthiopicBreakCharacter = (character, policy) => {
  if (!policy?.useLegacyEthiopicAmharicRules || character === undefined) {
    return false;
  }
  const codePoint = character.codePointAt(0);
  return codePoint !== undefined && codePoint >= 4961 && codePoint <= 4968;
};
var localeUsesEastAsianLineBreaking = (locale) => {
  const language = segmenterLocale(locale);
  if (language === undefined) {
    return;
  }
  const normalized = locale?.trim().replaceAll("_", "-").toLowerCase() ?? language;
  const cached = eastAsianLineBreakLocales.get(normalized);
  if (cached !== undefined) {
    return cached;
  }
  const subtags = normalized.split("-");
  const extensionIndex = subtags.findIndex((part, index) => index > 0 && part.length === 1);
  const explicitScript = subtags.slice(1, extensionIndex === -1 ? undefined : extensionIndex).find((part) => /^[a-z]{4}$/u.test(part));
  const script = explicitScript ? `${explicitScript[0]?.toUpperCase()}${explicitScript.slice(1)}` : new Intl.Locale(language).maximize().script;
  const result = WORD_HANGING_PUNCTUATION_LANGUAGES.has(language) || script !== undefined && EAST_ASIAN_LINE_BREAK_SCRIPTS.has(script);
  if (eastAsianLineBreakLocales.size >= LINE_BREAK_LOCALE_CACHE_LIMIT) {
    const oldestKey = eastAsianLineBreakLocales.keys().next().value;
    if (typeof oldestKey === "string") {
      eastAsianLineBreakLocales.delete(oldestKey);
    }
  }
  eastAsianLineBreakLocales.set(normalized, result);
  return result;
};
var usesEastAsianLineBreaking = (text, locale) => localeUsesEastAsianLineBreaking(locale) ?? CJK_SCRIPT.test(text);
var allowsBreak = (text, index, policy, usesEastAsianRules, nextLineStart) => {
  const previous = previousCodePoint(text, index);
  const next = nextLineStart ?? firstCodePoint(text, index);
  const appliesLineEdgeRestrictions = usesEastAsianRules || policy?.kinsoku === true || policy?.noLineBreaksBefore !== undefined || policy?.noLineBreaksAfter !== undefined;
  if (!appliesLineEdgeRestrictions) {
    return true;
  }
  const permitsSpacedPercentage = previous === " " && next === "%" && policy?.kinsoku !== true && policy?.noLineBreaksBefore === undefined && !usesEastAsianRules;
  if (permitsSpacedPercentage) {
    return !isProhibitedLineEnd(previous, policy);
  }
  return !isProhibitedLineEnd(previous, policy) && !isProhibitedLineStart(next, policy);
};
var pushBreak = (breaks, text, index, policy, usesEastAsianRules, nextLineStart) => {
  if (index <= 0 || index > text.length || breaks.at(-1) === index) {
    return;
  }
  if (text.charCodeAt(index) >= FIRST_COMBINING_MARK_CODE_POINT && !unicodeLineBoundaryPermitsBreak({
    previous: previousCodePoint(text, index),
    next: firstCodePoint(text, index)
  }) || isGlueCodeUnit(text.charCodeAt(index)) && !gluePermitsBreakBefore(previousCodePoint(text, index), text[index])) {
    return;
  }
  if (allowsBreak(text, index, policy, usesEastAsianRules, nextLineStart)) {
    breaks.push(index);
  }
};
var findSimpleGraphemeBreaks = (text) => {
  if (!SIMPLE_BREAK_TEXT.test(text)) {
    return;
  }
  const breaks = [];
  for (let index = 0;index < text.length; index += 1) {
    const codeUnit = text.charCodeAt(index);
    if (codeUnit >= 55296 && codeUnit <= 57343) {
      return;
    }
    if (codeUnit === 13 && text.charCodeAt(index + 1) === 10) {
      index += 1;
    }
    breaks.push(index + 1);
  }
  return breaks;
};
var findUnicodeGraphemeBreaks = (text, policy) => {
  const simpleBreaks = findSimpleGraphemeBreaks(text);
  if (simpleBreaks !== undefined) {
    return simpleBreaks;
  }
  const breaks = [];
  for (const segment of getSegmenter(graphemeSegmenters, "grapheme", policy?.locale).segment(text)) {
    const end = segment.index + segment.segment.length;
    let position = segment.index;
    for (const character of segment.segment) {
      position += character.length;
      if (position < end && (isBreakingWhitespace(character) || BREAK_AFTER_CHARACTER.has(character)) && unicodeLineBoundaryPermitsBreak({
        previous: character,
        next: firstCodePoint(text, position)
      })) {
        breaks.push(position);
      }
    }
    if (unicodeLineBoundaryPermitsBreak({
      previous: previousCodePoint(text, end),
      next: firstCodePoint(text, end)
    })) {
      breaks.push(end);
    }
  }
  return breaks;
};
var isSimpleWhitespace = (character, codePoint) => codePoint === 32 || codePoint >= 9 && codePoint <= 13 || codePoint > 127 && /\s/u.test(character);
var findSimpleBreaks = (text, policy) => {
  if (!SIMPLE_BREAK_TEXT.test(text)) {
    return;
  }
  const breaks = [];
  const usesEastAsianRules = usesEastAsianLineBreaking(text, policy?.locale);
  let whitespaceRunEnd = 0;
  let nextVisibleAfterWhitespace;
  for (let index = 0;index < text.length; index += 1) {
    const codePoint = text.charCodeAt(index);
    if (codePoint >= 55296 && codePoint <= 57343) {
      return;
    }
    if (codePoint === 13 && text.charCodeAt(index + 1) === 10) {
      continue;
    }
    const character = text[index];
    const isBreakableWhitespace = isSimpleWhitespace(character, codePoint) && !isGlueCodeUnit(codePoint);
    if (isBreakableWhitespace) {
      if (index >= whitespaceRunEnd) {
        whitespaceRunEnd = index + 1;
        let next = firstCodePoint(text, whitespaceRunEnd);
        while (next !== undefined && isBreakingWhitespace(next)) {
          whitespaceRunEnd += next.length;
          next = firstCodePoint(text, whitespaceRunEnd);
        }
        nextVisibleAfterWhitespace = next;
      }
      pushBreak(breaks, text, index + 1, policy, usesEastAsianRules, nextVisibleAfterWhitespace);
    } else if (BREAK_AFTER_CHARACTER.has(character) || isLegacyEthiopicBreakCharacter(character, policy)) {
      pushBreak(breaks, text, index + 1, policy, usesEastAsianRules);
    }
  }
  return breaks;
};
var findUnicodeBreaks = (text, policy) => {
  if (text.length === 0) {
    return [];
  }
  const simpleBreaks = findSimpleBreaks(text, policy);
  if (simpleBreaks !== undefined) {
    return simpleBreaks;
  }
  const breaks = [];
  const usesEastAsianRules = usesEastAsianLineBreaking(text, policy?.locale);
  const graphemeBreaks = findUnicodeGraphemeBreaks(text, policy);
  let whitespaceRunEnd = 0;
  let nextVisibleAfterWhitespace;
  for (const index of graphemeBreaks) {
    const previous = previousCodePoint(text, index);
    if (previous !== undefined && isBreakingWhitespace(previous)) {
      if (index > whitespaceRunEnd) {
        whitespaceRunEnd = index;
        let next = firstCodePoint(text, whitespaceRunEnd);
        while (next !== undefined && isBreakingWhitespace(next)) {
          whitespaceRunEnd += next.length;
          next = firstCodePoint(text, whitespaceRunEnd);
        }
        nextVisibleAfterWhitespace = next;
      }
      pushBreak(breaks, text, index, policy, usesEastAsianRules, nextVisibleAfterWhitespace);
    } else if (previous !== undefined && (BREAK_AFTER_CHARACTER.has(previous) || isLegacyEthiopicBreakCharacter(previous, policy))) {
      pushBreak(breaks, text, index, policy, usesEastAsianRules);
    }
  }
  const dictionaryBreaks = dictionaryWordBreaks(text, policy?.locale);
  const hasCjk = CJK_SCRIPT.test(text);
  if (dictionaryBreaks.length === 0 && !hasCjk)
    return breaks;
  for (const end of dictionaryBreaks) {
    pushBreak(breaks, text, end, policy, usesEastAsianRules);
  }
  if (hasCjk) {
    for (const index of graphemeBreaks) {
      const previous = previousCodePoint(text, index);
      if (isCjkLineBreakParticipant(previous, policy)) {
        pushBreak(breaks, text, index, policy, usesEastAsianRules);
      }
    }
  }
  return [...new Set(breaks)].sort((left, right) => left - right);
};
var isAllCapsWord = (text, locale) => {
  const letters = [...text].filter((character) => /\p{Letter}/u.test(character)).join("");
  if (letters.length === 0) {
    return false;
  }
  const casingLocale = segmenterLocale(locale);
  return letters === letters.toLocaleUpperCase(casingLocale) && letters !== letters.toLocaleLowerCase(casingLocale);
};
var findPatternHyphenationBreaks = (text, policy) => {
  if (text.length > MAX_HYPHENATION_WORD_LENGTH || text.includes(SOFT_HYPHEN)) {
    return [];
  }
  const dictionary = hyphenationDictionaryFor(policy?.locale);
  if (!dictionary) {
    return [];
  }
  if (policy?.doNotHyphenateCaps && (policy.renderedAllCaps === true || isAllCapsWord(text, policy.locale))) {
    return [];
  }
  const hyphenate = hyphenatorOrRequest(dictionary);
  if (!hyphenate) {
    return [];
  }
  const hyphenated = hyphenate(text);
  const breaks = [];
  let sourceOffset = 0;
  for (const character of hyphenated) {
    if (character === SOFT_HYPHEN) {
      breaks.push(sourceOffset);
      continue;
    }
    sourceOffset += character.length;
  }
  return sourceOffset === text.length ? breaks : [];
};
var isDefaultHangingPunctuation = (text, policy) => {
  const language = segmenterLocale(policy?.locale);
  if (!language || !WORD_HANGING_PUNCTUATION_LANGUAGES.has(language)) {
    return false;
  }
  const characters = [...text];
  return characters.length > 0 && characters.every((character) => isProhibitedLineStart(character, policy));
};
var defaultLineBreakProvider = {
  findBreaks: findUnicodeBreaks,
  findGraphemeBreaks: findUnicodeGraphemeBreaks,
  findHyphenationBreaks: findPatternHyphenationBreaks,
  isHangingPunctuation: isDefaultHangingPunctuation
};
var activeLineBreakProvider = defaultLineBreakProvider;
var lineBreakProviderGeneration = 0;
var getLineBreakProvider = () => activeLineBreakProvider;
var getLineBreakProviderGeneration = () => lineBreakProviderGeneration + getHyphenationDictionaryGeneration();
var setLineBreakProvider = (provider) => {
  activeLineBreakProvider = provider;
  lineBreakProviderGeneration += 1;
};
var resetLineBreakProvider = () => {
  activeLineBreakProvider = defaultLineBreakProvider;
  lineBreakProviderGeneration += 1;
};
export {
  DICTIONARY_BREAK_SCRIPT,
  MAX_HYPHENATION_WORD_LENGTH,
  defaultLineBreakProvider,
  dictionaryWordBreaks,
  getLineBreakProvider,
  getLineBreakProviderGeneration,
  gluePermitsBreakBefore,
  isNonBreakingGlue,
  resetLineBreakProvider,
  setLineBreakProvider,
  unicodeLineBoundaryPermitsBreak
};
