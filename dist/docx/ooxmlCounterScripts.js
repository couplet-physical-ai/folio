// src/docx/ooxmlCounterScripts.ts
var MAX_SPELLED_VALUE = 999999;
var DIGIT_SET_PERIOD = 32767;
var MAX_LETTER_REPEATS = 30;
var wrapCounter = (value, period) => value < 1 ? 0 : (value - 1) % period + 1;
var codePointRange = (first, last) => Array.from({ length: last - first + 1 }, (_, offset) => String.fromCodePoint(first + offset));
var substituteDigits = (value, glyphs) => [...String(value)].map((digit) => glyphs[Number(digit)] ?? digit).join("");
var enumerated = (value, glyphs) => value >= 1 && value <= glyphs.length ? glyphs[value - 1] : undefined;
var cycled = (value, letters) => value >= 1 ? letters[(value - 1) % letters.length] : undefined;
var repeatedLetter = (value, letters, period = letters.length * MAX_LETTER_REPEATS) => {
  const position = wrapCounter(value, period);
  if (position === 0) {
    return " ";
  }
  const letter = letters[(position - 1) % letters.length] ?? "";
  return letter.repeat(Math.ceil(position / letters.length));
};
var chars = (text) => [...text];
var CHINESE_THOUSANDS = {
  digits: chars("〇一二三四五六七八九"),
  places: ["十", "百", "千"],
  tenThousand: "万",
  zeroGap: "〇",
  bareOne: "teens",
  bareOneTenThousand: false
};
var TAIWANESE_THOUSANDS = {
  ...CHINESE_THOUSANDS,
  digits: chars("零一二三四五六七八九"),
  tenThousand: "萬",
  zeroGap: "零"
};
var CHINESE_LEGAL_SIMPLIFIED = {
  digits: chars("零壹贰叁肆伍陆柒捌玖"),
  places: ["拾", "佰", "仟"],
  tenThousand: "萬",
  zeroGap: "零",
  bareOne: "never",
  bareOneTenThousand: false
};
var CHINESE_LEGAL_TRADITIONAL = {
  ...CHINESE_LEGAL_SIMPLIFIED,
  digits: chars("零壹貳參肆伍陸柒捌玖")
};
var JAPANESE_COUNTING = {
  digits: chars("〇一二三四五六七八九"),
  places: ["十", "百", "千"],
  tenThousand: "万",
  bareOne: "always",
  bareOneTenThousand: false
};
var JAPANESE_LEGAL = {
  digits: chars("〇壱弐参四伍六七八九"),
  places: ["拾", "百", "阡"],
  tenThousand: "萬",
  bareOne: "never",
  bareOneTenThousand: false
};
var KOREAN_COUNTING = {
  digits: chars("영일이삼사오육칠팔구"),
  places: ["십", "백", "천"],
  tenThousand: "만",
  bareOne: "always",
  bareOneTenThousand: true
};
var placeValueGroup = (group, numerals, teens, afterTenThousand) => {
  const [ten, hundred, thousand] = numerals.places;
  const columns = [
    { size: 1000, glyph: thousand },
    { size: 100, glyph: hundred },
    { size: 10, glyph: ten },
    { size: 1, glyph: "" }
  ];
  let text = "";
  let skipped = false;
  for (const { size, glyph } of columns) {
    const digit = Math.floor(group / size) % 10;
    if (digit === 0) {
      skipped ||= text.length > 0;
      continue;
    }
    if (skipped && numerals.zeroGap !== undefined) {
      text += numerals.zeroGap;
    }
    skipped = false;
    const omitOne = digit === 1 && size > 1 && (numerals.bareOne === "always" || numerals.bareOne === "teens" && teens) && !(afterTenThousand && size === 1000);
    text += (omitOne ? "" : numerals.digits[digit] ?? "") + glyph;
  }
  return text;
};
var placeValue = (value, numerals) => {
  if (value > MAX_SPELLED_VALUE) {
    return;
  }
  if (value === 0) {
    return numerals.digits[0];
  }
  const upper = Math.floor(value / 1e4);
  const lower = value % 1e4;
  if (upper === 0) {
    return placeValueGroup(lower, numerals, value >= 10 && value < 20, false);
  }
  let text = (upper === 1 && numerals.bareOneTenThousand ? "" : placeValueGroup(upper, numerals, false, false)) + numerals.tenThousand;
  if (lower === 0) {
    return text;
  }
  if (lower < 1000 && numerals.zeroGap !== undefined) {
    text += numerals.zeroGap;
  }
  return text + placeValueGroup(lower, numerals, false, true);
};
var CHINESE_COUNTING_DIGITS = chars("○一二三四五六七八九");
var chineseCounting = (value) => {
  if (value < 10) {
    return CHINESE_COUNTING_DIGITS[value] ?? "";
  }
  if (value >= 100) {
    return substituteDigits(value, CHINESE_COUNTING_DIGITS);
  }
  const tens = Math.floor(value / 10);
  const ones = value % 10;
  return (tens === 1 ? "" : CHINESE_COUNTING_DIGITS[tens] ?? "") + "十" + (ones === 0 ? "" : CHINESE_COUNTING_DIGITS[ones] ?? "");
};
var KOREAN_NATIVE_ONES = [
  "",
  "하나",
  "둘",
  "셋",
  "넷",
  "다섯",
  "여섯",
  "일곱",
  "여덟",
  "아홉"
];
var KOREAN_NATIVE_TENS = [
  "",
  "열",
  "스물",
  "서른",
  "마흔",
  "쉰",
  "예순",
  "일흔",
  "여든",
  "아흔"
];
var koreanLegal = (value) => {
  if (value < 1) {
    return;
  }
  if (value > 99) {
    return placeValue(value, KOREAN_COUNTING);
  }
  const tens = KOREAN_NATIVE_TENS[Math.floor(value / 10)] ?? "";
  const ones = KOREAN_NATIVE_ONES[value % 10] ?? "";
  return tens + ones;
};
var HEAVENLY_STEMS = chars("甲乙丙丁戊己庚辛壬癸");
var EARTHLY_BRANCHES = chars("子丑寅卯辰巳午未申酉戍亥");
var sexagenaryCycle = (value) => {
  if (value < 1) {
    return;
  }
  const index = value - 1;
  return `${HEAVENLY_STEMS[index % 10] ?? ""}${EARTHLY_BRANCHES[index % 12] ?? ""}`;
};
var ENCLOSED_CIRCLE = codePointRange(9312, 9331);
var ENCLOSED_PAREN = codePointRange(9332, 9351);
var ENCLOSED_FULLSTOP = codePointRange(9352, 9371);
var IDEOGRAPH_ENCLOSED = codePointRange(12832, 12841);
var FULL_WIDTH_DIGITS = codePointRange(65296, 65305);
var IDEOGRAPH_DIGITS = chars("〇一二三四五六七八九");
var GANADA = chars("가나다라마바사아자차카타파하");
var CHOSUNG = chars("ㄱㄴㄷㄹㅁㅂㅅㅇㅈㅊㅋㅌㅍㅎ");
var AIUEO_FULL_WIDTH = chars("アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワヲン");
var AIUEO_HALF_WIDTH = chars("ｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉﾊﾋﾌﾍﾎﾏﾐﾑﾒﾓﾔﾕﾖﾗﾘﾙﾚﾛﾜｦﾝ");
var IROHA_FULL_WIDTH = chars("イロハニホヘトチリヌルヲワカヨタレソツネナラムウヰノオクヤマケフコエテアサキユメミシヱヒモセスン");
var IROHA_HALF_WIDTH = chars("ｲﾛﾊﾆﾎﾍﾄﾁﾘﾇﾙｦﾜｶﾖﾀﾚｿﾂﾈﾅﾗﾑｳヰﾉｵｸﾔﾏｹﾌｺｴﾃｱｻｷﾕﾒﾐｼヱﾋﾓｾｽﾝ");
var THAI_LETTERS = codePointRange(3585, 3630).filter((letter) => !["ฃ", "ฅ", "ฆ", "ฤ", "ฦ"].includes(letter));
var THAI_DIGITS = codePointRange(3664, 3673);
var THAI_DIGIT_WORDS = [
  "ศูนย์",
  "หนึ่ง",
  "สอง",
  "สาม",
  "สี่",
  "ห้า",
  "หก",
  "เจ็ด",
  "แปด",
  "เก้า"
];
var THAI_HIGH_PLACES = ["ร้อย", "พัน", "หมื่น", "แสน"];
var thaiTensPrefix = (digit) => {
  if (digit === 1) {
    return "";
  }
  return digit === 2 ? "ยี่" : THAI_DIGIT_WORDS[digit] ?? "";
};
var thaiCounting = (value) => {
  if (value > MAX_SPELLED_VALUE) {
    return;
  }
  if (value === 0) {
    return THAI_DIGIT_WORDS[0];
  }
  const digits = [...String(value)].map(Number);
  let text = "";
  digits.forEach((digit, index) => {
    const place = digits.length - 1 - index;
    if (digit === 0) {
      return;
    }
    if (place === 0) {
      text += digit === 1 && value > 1 ? "เอ็ด" : THAI_DIGIT_WORDS[digit] ?? "";
    } else if (place === 1) {
      text += `${thaiTensPrefix(digit)}สิบ`;
    } else {
      text += `${THAI_DIGIT_WORDS[digit] ?? ""}${THAI_HIGH_PLACES[place - 2] ?? ""}`;
    }
  });
  return text;
};
var DEVANAGARI_CONSONANTS = codePointRange(2325, 2361);
var DEVANAGARI_VOWELS = [...codePointRange(2309, 2324), "अं", "अः"];
var DEVANAGARI_PERIOD = 304;
var DEVANAGARI_DIGITS = codePointRange(2406, 2415);
var RUSSIAN_LOWER = codePointRange(1072, 1103).filter((letter) => !["й", "ъ", "ь"].includes(letter));
var VIETNAMESE_TONE_MARKS = new Set([
  "̀",
  "́",
  "̃",
  "̉",
  "̣"
]);
var vietnameseText = (text) => {
  let result = "";
  let tones = "";
  let base = "";
  const flush = () => {
    result += base.normalize("NFC") + tones;
    base = "";
    tones = "";
  };
  for (const char of text.normalize("NFD")) {
    if (VIETNAMESE_TONE_MARKS.has(char)) {
      tones += char;
    } else if (/\p{M}/u.test(char)) {
      base += char;
    } else {
      flush();
      base = char;
    }
  }
  flush();
  return result;
};
var VIETNAMESE_DIGIT_WORDS = [
  "không",
  "một",
  "hai",
  "ba",
  "bốn",
  "năm",
  "sáu",
  "bảy",
  "tám",
  "chín"
];
var vietnameseBelowHundred = (value) => {
  if (value < 10) {
    return VIETNAMESE_DIGIT_WORDS[value] ?? "";
  }
  const tens = Math.floor(value / 10);
  const ones = value % 10;
  const tensWords = tens === 1 ? "mười" : `${VIETNAMESE_DIGIT_WORDS[tens] ?? ""} mươi`;
  if (ones === 0) {
    return tensWords;
  }
  let onesWord = VIETNAMESE_DIGIT_WORDS[ones] ?? "";
  if (ones === 5) {
    onesWord = "lăm";
  } else if (ones === 1 && tens > 1) {
    onesWord = "mốt";
  }
  return `${tensWords} ${onesWord}`;
};
var vietnameseCounting = (value) => {
  if (value === 0) {
    return vietnameseText(VIETNAMESE_DIGIT_WORDS[0]);
  }
  const position = wrapCounter(value, 1000);
  if (position === 1000) {
    return vietnameseText("một ngàn");
  }
  const hundreds = Math.floor(position / 100);
  const rest = position % 100;
  if (hundreds === 0) {
    return vietnameseText(vietnameseBelowHundred(rest));
  }
  const hundredsWords = `${VIETNAMESE_DIGIT_WORDS[hundreds] ?? ""} trăm`;
  if (rest === 0) {
    return vietnameseText(hundredsWords);
  }
  const joiner = rest < 10 ? "lẻ " : "";
  return vietnameseText(`${hundredsWords} ${joiner}${vietnameseBelowHundred(rest)}`);
};
var formatScriptCounter = (value, format) => {
  switch (format) {
    case "chineseCounting":
    case "taiwaneseCounting":
      return chineseCounting(value);
    case "chineseCountingThousand":
      return placeValue(value, CHINESE_THOUSANDS);
    case "taiwaneseCountingThousand":
      return placeValue(value, TAIWANESE_THOUSANDS);
    case "chineseLegalSimplified":
      return placeValue(value, CHINESE_LEGAL_SIMPLIFIED);
    case "ideographLegalTraditional":
      return placeValue(value, CHINESE_LEGAL_TRADITIONAL);
    case "japaneseCounting":
      return placeValue(value, JAPANESE_COUNTING);
    case "japaneseLegal":
      return placeValue(value, JAPANESE_LEGAL);
    case "koreanCounting":
      return placeValue(value, KOREAN_COUNTING);
    case "koreanLegal":
      return koreanLegal(value);
    case "taiwaneseDigital":
      return substituteDigits(value, CHINESE_COUNTING_DIGITS);
    case "ideographDigital":
      return substituteDigits(value, IDEOGRAPH_DIGITS);
    case "japaneseDigitalTenThousand":
      return value < 1e4 ? substituteDigits(value, IDEOGRAPH_DIGITS) : "";
    case "koreanDigital":
      return substituteDigits(value, KOREAN_COUNTING.digits);
    case "koreanDigital2":
      return value === 0 ? "零" : substituteDigits(value, TAIWANESE_THOUSANDS.digits);
    case "decimalFullWidth":
    case "decimalFullWidth2":
      return substituteDigits(value, FULL_WIDTH_DIGITS);
    case "decimalHalfWidth":
      return String(value);
    case "decimalEnclosedCircle":
      return enumerated(value, ENCLOSED_CIRCLE);
    case "decimalEnclosedCircleChinese":
      return enumerated(value, ENCLOSED_CIRCLE.slice(0, 10));
    case "decimalEnclosedFullstop":
      return enumerated(value, ENCLOSED_FULLSTOP);
    case "decimalEnclosedParen":
      return enumerated(value, ENCLOSED_PAREN) ?? `(${value})`;
    case "ideographEnclosedCircle":
      return enumerated(value, IDEOGRAPH_ENCLOSED);
    case "ideographTraditional":
      return enumerated(value, HEAVENLY_STEMS);
    case "ideographZodiac":
      return enumerated(value, EARTHLY_BRANCHES);
    case "ideographZodiacTraditional":
      return sexagenaryCycle(value);
    case "ganada":
      return cycled(value, GANADA);
    case "chosung":
      return cycled(value, CHOSUNG);
    case "aiueo":
      return cycled(value, AIUEO_HALF_WIDTH);
    case "aiueoFullWidth":
      return cycled(value, AIUEO_FULL_WIDTH);
    case "iroha":
      return cycled(value, IROHA_HALF_WIDTH);
    case "irohaFullWidth":
      return cycled(value, IROHA_FULL_WIDTH);
    case "thaiNumbers":
      return substituteDigits(wrapCounter(value, DIGIT_SET_PERIOD), THAI_DIGITS);
    case "thaiLetters":
      return repeatedLetter(value, THAI_LETTERS);
    case "thaiCounting":
      return thaiCounting(value);
    case "hindiNumbers":
      return substituteDigits(value, DEVANAGARI_DIGITS);
    case "hindiVowels":
      return repeatedLetter(value, DEVANAGARI_CONSONANTS, DEVANAGARI_PERIOD);
    case "hindiConsonants":
      return repeatedLetter(value, DEVANAGARI_VOWELS, DEVANAGARI_PERIOD);
    case "russianLower":
      return repeatedLetter(value, RUSSIAN_LOWER);
    case "russianUpper":
      return repeatedLetter(value, RUSSIAN_LOWER).toUpperCase();
    case "vietnameseCounting":
      return vietnameseCounting(value);
    default:
      return;
  }
};
export {
  DIGIT_SET_PERIOD,
  MAX_LETTER_REPEATS,
  formatScriptCounter,
  wrapCounter
};
