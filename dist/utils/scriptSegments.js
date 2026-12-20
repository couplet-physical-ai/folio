// src/utils/scriptSegments.ts
var SCRIPT_CLASS = {
  eastAsia: "eastAsia",
  complex: "complex",
  hAnsi: "hAnsi",
  western: "western"
};
function hasDistinctHAnsiFont({
  fontFamily,
  alternateFontFamily,
  hAnsiFontFamily,
  hAnsiAlternateFontFamily
}) {
  return hAnsiFontFamily !== undefined && (hAnsiFontFamily !== fontFamily || hAnsiAlternateFontFamily !== alternateFontFamily);
}
function isCjkCodePoint(cp) {
  return cp >= 11904 && cp <= 12287 || cp >= 12288 && cp <= 13311 || cp >= 13312 && cp <= 19903 || cp >= 19968 && cp <= 40959 || cp >= 43360 && cp <= 43391 || cp >= 44032 && cp <= 55295 || cp >= 4352 && cp <= 4607 || cp >= 63744 && cp <= 64255 || cp >= 65072 && cp <= 65103 || cp >= 65280 && cp <= 65519 || cp >= 131072 && cp <= 262143;
}
function hasCjk(text) {
  for (const ch of text) {
    if (isCjkCodePoint(ch.codePointAt(0))) {
      return true;
    }
  }
  return false;
}
function isComplexScriptCodePoint(cp) {
  return cp >= 1424 && cp <= 1535 || cp >= 1536 && cp <= 1791 || cp >= 1792 && cp <= 1871 || cp >= 1872 && cp <= 1919 || cp >= 1920 && cp <= 1983 || cp >= 1984 && cp <= 2047 || cp >= 2048 && cp <= 2111 || cp >= 2112 && cp <= 2143 || cp >= 2144 && cp <= 2159 || cp >= 2160 && cp <= 2207 || cp >= 2208 && cp <= 2303 || cp >= 2304 && cp <= 3455 || cp >= 3456 && cp <= 3583 || cp >= 3584 && cp <= 3711 || cp >= 3712 && cp <= 3839 || cp >= 3840 && cp <= 4095 || cp >= 4096 && cp <= 4255 || cp >= 6016 && cp <= 6143 || cp >= 64285 && cp <= 64335 || cp >= 64336 && cp <= 65023 || cp >= 65136 && cp <= 65279 || cp >= 68864 && cp <= 68927 || cp >= 69312 && cp <= 69375 || cp >= 69424 && cp <= 69487 || cp >= 69488 && cp <= 69551 || cp >= 125184 && cp <= 125279 || cp >= 126464 && cp <= 126719;
}
function isEastAsiaHintCodePoint(cp) {
  return cp === 161 || cp === 164 || cp === 167 || cp === 168 || cp === 170 || cp === 173 || cp === 175 || cp >= 176 && cp <= 180 || cp >= 182 && cp <= 186 || cp >= 188 && cp <= 191 || cp === 215 || cp === 247 || cp >= 688 && cp <= 879 || cp >= 880 && cp <= 1023 || cp >= 1024 && cp <= 1279 || cp >= 8192 && cp <= 8238 || cp >= 8240 && cp <= 10175 || cp >= 57344 && cp <= 63743 || cp >= 64256 && cp <= 64284;
}
function isHAnsiCodePoint(cp) {
  return cp >= 160 && cp <= 65535 && !isComplexScriptCodePoint(cp) && !isCjkCodePoint(cp);
}
function eastAsiaHintApplies(run) {
  return run.eastAsiaHint === true && run.forceComplexScript !== true && run.rtl !== true;
}
function scriptClassOf(cp, options = {}) {
  const { eastAsiaHint = false, hasHAnsiFont = false } = options;
  if (isCjkCodePoint(cp) || eastAsiaHint && isEastAsiaHintCodePoint(cp)) {
    return SCRIPT_CLASS.eastAsia;
  }
  if (isComplexScriptCodePoint(cp)) {
    return SCRIPT_CLASS.complex;
  }
  if (hasHAnsiFont && isHAnsiCodePoint(cp) && !(eastAsiaHint && isEastAsiaHintCodePoint(cp))) {
    return SCRIPT_CLASS.hAnsi;
  }
  return SCRIPT_CLASS.western;
}
var COMBINING_MARK = /^\p{M}$/u;
function extendsCluster(cp) {
  return cp === 8205 || cp >= 768 && COMBINING_MARK.test(String.fromCodePoint(cp));
}
function createScriptClassifier(options = {}) {
  let previous;
  return (cp) => {
    const own = scriptClassOf(cp, options);
    const script = previous !== undefined && own !== previous && extendsCluster(cp) ? previous : own;
    previous = script;
    return script;
  };
}
function isRightToLeftCodePoint(cp) {
  return cp >= 1424 && cp <= 1535 || cp >= 1536 && cp <= 1791 || cp >= 1792 && cp <= 1871 || cp >= 1872 && cp <= 1919 || cp >= 1920 && cp <= 1983 || cp >= 1984 && cp <= 2047 || cp >= 2048 && cp <= 2111 || cp >= 2112 && cp <= 2143 || cp >= 2144 && cp <= 2159 || cp >= 2160 && cp <= 2207 || cp >= 2208 && cp <= 2303 || cp >= 64285 && cp <= 64335 || cp >= 64336 && cp <= 65023 || cp >= 65136 && cp <= 65279 || cp >= 68864 && cp <= 68927 || cp >= 69312 && cp <= 69375 || cp >= 69424 && cp <= 69487 || cp >= 69488 && cp <= 69551 || cp >= 125184 && cp <= 125279 || cp >= 126464 && cp <= 126719;
}
function hasRightToLeft(text) {
  for (const ch of text) {
    if (isRightToLeftCodePoint(ch.codePointAt(0))) {
      return true;
    }
  }
  return false;
}
var RIGHT_TO_LEFT_CONTROL = /[\u200F\u202B\u202E\u2067]/u;
var ordersRightToLeft = (text) => RIGHT_TO_LEFT_CONTROL.test(text) || hasRightToLeft(text);
function isArabicCodePoint(cp) {
  return cp >= 1536 && cp <= 1791 || cp >= 1872 && cp <= 1919 || cp >= 2160 && cp <= 2207 || cp >= 2208 && cp <= 2303 || cp >= 64336 && cp <= 65023 || cp >= 65136 && cp <= 65279 || cp >= 69312 && cp <= 69375 || cp >= 126464 && cp <= 126719;
}
function detectRunScript(text) {
  for (const ch of text) {
    if (isArabicCodePoint(ch.codePointAt(0))) {
      return "Arab";
    }
  }
  return;
}
function hasComplexScript(text) {
  for (const ch of text) {
    if (isComplexScriptCodePoint(ch.codePointAt(0))) {
      return true;
    }
  }
  return false;
}
function hasEastAsiaSlotText(text, eastAsiaHint = false) {
  if (!eastAsiaHint) {
    return hasCjk(text);
  }
  const classify = createScriptClassifier({ eastAsiaHint: true });
  for (const ch of text) {
    if (classify(ch.codePointAt(0)) === SCRIPT_CLASS.eastAsia) {
      return true;
    }
  }
  return false;
}
function hasHAnsiSlotText(text, options = {}) {
  const { eastAsiaHint = false } = options;
  const classify = createScriptClassifier({ eastAsiaHint, hasHAnsiFont: true });
  for (const ch of text) {
    if (classify(ch.codePointAt(0)) === SCRIPT_CLASS.hAnsi) {
      return true;
    }
  }
  return false;
}
function segmentByScript(text, options = {}) {
  const segments = [];
  let current = "";
  let currentScript = SCRIPT_CLASS.western;
  const classify = createScriptClassifier(options);
  for (const ch of text) {
    const script = classify(ch.codePointAt(0));
    if (current.length === 0) {
      current = ch;
      currentScript = script;
      continue;
    }
    if (script === currentScript) {
      current += ch;
      continue;
    }
    segments.push({ text: current, script: currentScript });
    current = ch;
    currentScript = script;
  }
  if (current.length > 0) {
    segments.push({ text: current, script: currentScript });
  }
  return segments;
}
export {
  SCRIPT_CLASS,
  createScriptClassifier,
  detectRunScript,
  eastAsiaHintApplies,
  hasCjk,
  hasComplexScript,
  hasDistinctHAnsiFont,
  hasEastAsiaSlotText,
  hasHAnsiSlotText,
  hasRightToLeft,
  isArabicCodePoint,
  isCjkCodePoint,
  isComplexScriptCodePoint,
  isEastAsiaHintCodePoint,
  isHAnsiCodePoint,
  isRightToLeftCodePoint,
  ordersRightToLeft,
  scriptClassOf,
  segmentByScript
};
