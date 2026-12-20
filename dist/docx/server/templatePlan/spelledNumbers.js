// src/docx/server/templatePlan/spelledNumbers.ts
var UNITS = [
  "",
  "one",
  "two",
  "three",
  "four",
  "five",
  "six",
  "seven",
  "eight",
  "nine",
  "ten",
  "eleven",
  "twelve",
  "thirteen",
  "fourteen",
  "fifteen",
  "sixteen",
  "seventeen",
  "eighteen",
  "nineteen"
];
var TENS = [
  "",
  "",
  "twenty",
  "thirty",
  "forty",
  "fifty",
  "sixty",
  "seventy",
  "eighty",
  "ninety"
];
var IRREGULAR_ORDINALS = {
  one: "first",
  two: "second",
  three: "third",
  five: "fifth",
  eight: "eighth",
  nine: "ninth",
  twelve: "twelfth"
};
var SPELLED_MAX = 999999;
var belowHundred = (value) => {
  if (value < 20) {
    return UNITS[value] ?? "";
  }
  const unit = value % 10;
  const tens = TENS[Math.floor(value / 10)] ?? "";
  return unit === 0 ? tens : `${tens}-${UNITS[unit] ?? ""}`;
};
var belowThousand = (value) => {
  const hundreds = Math.floor(value / 100);
  const rest = value % 100;
  const words = [];
  if (hundreds > 0) {
    words.push(`${UNITS[hundreds] ?? ""} hundred`);
  }
  if (rest > 0) {
    words.push(belowHundred(rest));
  }
  return words.join(" ");
};
var lowerCardinal = (value) => {
  const thousands = Math.floor(value / 1000);
  const rest = value % 1000;
  const words = [];
  if (thousands > 0) {
    words.push(`${belowThousand(thousands)} thousand`);
  }
  if (rest > 0) {
    words.push(belowThousand(rest));
  }
  return words.join(" ");
};
var capitalised = (words) => words.replace(/^\p{Ll}/u, (initial) => initial.toUpperCase());
var ordinalWord = (word) => IRREGULAR_ORDINALS[word] ?? (word.endsWith("y") ? word.replace(/y$/u, "ieth") : `${word}th`);
var known = (value) => Number.isInteger(value) && value >= 1 && value <= SPELLED_MAX;
var englishCardinal = (value) => known(value) ? capitalised(lowerCardinal(value)) : null;
var englishOrdinal = (value) => known(value) ? capitalised(lowerCardinal(value).replace(/[a-z]+$/u, ordinalWord)) : null;
export {
  englishCardinal,
  englishOrdinal
};
