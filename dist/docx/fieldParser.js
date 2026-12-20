// src/docx/fieldParser.ts
import { zonedTime } from "../fields/fieldClock.js";
import { parseFieldState } from "./fieldState.js";
import { formatOoxmlCounter } from "./ooxmlCounterFormatter.js";
import { FieldTypeSchema, narrowEnum } from "./parserEnums.js";
import { parseRun } from "./runParser.js";
import { findChildren, getAttribute } from "./xmlParser.js";
var KNOWN_FIELD_TYPES = [
  "PAGE",
  "NUMPAGES",
  "NUMWORDS",
  "NUMCHARS",
  "DATE",
  "TIME",
  "CREATEDATE",
  "SAVEDATE",
  "PRINTDATE",
  "EDITTIME",
  "AUTHOR",
  "TITLE",
  "SUBJECT",
  "KEYWORDS",
  "COMMENTS",
  "FILENAME",
  "FILESIZE",
  "TEMPLATE",
  "REVNUM",
  "DOCPROPERTY",
  "DOCVARIABLE",
  "REF",
  "PAGEREF",
  "NOTEREF",
  "HYPERLINK",
  "TOC",
  "TOA",
  "INDEX",
  "SEQ",
  "STYLEREF",
  "AUTONUM",
  "AUTONUMLGL",
  "AUTONUMOUT",
  "LISTNUM",
  "SECTION",
  "SECTIONPAGES",
  "USERADDRESS",
  "USERNAME",
  "USERINITIALS",
  "IF",
  "MERGEFIELD",
  "NEXT",
  "NEXTIF",
  "ASK",
  "SET",
  "QUOTE",
  "INCLUDETEXT",
  "INCLUDEPICTURE",
  "SYMBOL",
  "ADVANCE"
];
function parseFieldType(instruction) {
  if (!instruction) {
    return "UNKNOWN";
  }
  const trimmed = instruction.trim();
  const match = /^\\?(?<name>[A-Z][A-Z0-9]*)/iu.exec(trimmed);
  if (!match) {
    return "UNKNOWN";
  }
  const fieldName = match.groups["name"].toUpperCase();
  return narrowEnum(fieldName, FieldTypeSchema) ?? "UNKNOWN";
}
function isKnownFieldType(type) {
  const narrowed = narrowEnum(type, FieldTypeSchema);
  return narrowed !== undefined && narrowed !== "UNKNOWN";
}
function parseFieldInstruction(instruction) {
  const type = parseFieldType(instruction);
  const trimmed = instruction.trim();
  const switches = [];
  const nameMatch = /^\\?(?:[A-Z][A-Z0-9]*)/iu.exec(trimmed);
  const fieldNameEnd = nameMatch ? nameMatch[0].length : 0;
  const remaining = trimmed.slice(fieldNameEnd).trim();
  const switchRegex = /\\(?<switch>\*|@|#|!|[a-z])\s*(?:"(?<quoted>[^"]*)"|(?<unquoted>[\S]*))?/giu;
  let switchMatch;
  const switchPositions = [];
  while ((switchMatch = switchRegex.exec(remaining)) !== null) {
    const groups = switchMatch.groups;
    const sw = {
      switch: groups["switch"]
    };
    if (groups["quoted"]) {
      sw.value = groups["quoted"];
    } else if (groups["unquoted"]) {
      sw.value = groups["unquoted"];
    }
    switches.push(sw);
    switchPositions.push({
      start: switchMatch.index,
      end: switchMatch.index + switchMatch[0].length
    });
  }
  let argument;
  if (remaining.length > 0) {
    const firstSwitchPos = switchPositions.length > 0 ? switchPositions[0].start : remaining.length;
    const beforeSwitch = remaining.slice(0, firstSwitchPos).trim();
    if (beforeSwitch.startsWith('"') && beforeSwitch.endsWith('"')) {
      argument = beforeSwitch.slice(1, -1);
    } else if (beforeSwitch) {
      argument = beforeSwitch;
    }
  }
  return {
    type,
    raw: instruction,
    ...argument !== undefined ? { argument } : {},
    switches
  };
}
function getFormatSwitch(instruction) {
  const formatSwitch = instruction.switches.find((s) => s.switch === "*" || s.switch === "@");
  return formatSwitch?.value;
}
function getNumericPictureSwitch(instruction) {
  const pictureSwitch = instruction.switches.find((s) => s.switch === "#");
  return pictureSwitch?.value;
}
function hasMergeFormat(instruction) {
  const formatSwitch = instruction.switches.find((s) => s.switch === "*");
  return formatSwitch?.value?.toUpperCase() === "MERGEFORMAT";
}
function parseSimpleField(node, styles, theme) {
  const instruction = getAttribute(node, "w", "instr") ?? "";
  const fieldType = parseFieldType(instruction);
  const field = {
    type: "simpleField",
    instruction,
    fieldType,
    content: [],
    ...parseFieldState(node)
  };
  const children = findChildren(node, "w", "r");
  for (const child of children) {
    const run = parseRun(child, styles, theme);
    field.content.push(run);
  }
  return field;
}
function createComplexFieldContext() {
  return {
    state: "outside",
    instruction: "",
    codeRuns: [],
    resultRuns: [],
    fldLock: false,
    dirty: false,
    nestingLevel: 0
  };
}
function resetComplexFieldContext(ctx) {
  ctx.state = "code";
  ctx.instruction = "";
  ctx.codeRuns = [];
  ctx.resultRuns = [];
  ctx.fldLock = false;
  ctx.dirty = false;
}
function finalizeComplexField(ctx) {
  return {
    type: "complexField",
    instruction: ctx.instruction,
    fieldType: parseFieldType(ctx.instruction),
    fieldCode: ctx.codeRuns,
    fieldResult: ctx.resultRuns,
    ...ctx.fldLock && { fldLock: true },
    ...ctx.dirty && { dirty: true }
  };
}
function getFieldDisplayValue(field) {
  const displayText = (content) => content.map((child) => {
    switch (child.type) {
      case "run":
        return getRunText(child);
      case "hyperlink":
        return displayText(child.children);
      case "inlineWrapper":
      case "insertion":
      case "deletion":
      case "moveFrom":
      case "moveTo":
        return displayText(child.content);
      case "preservedInline":
        return child.text;
      default:
        return "";
    }
  }).join("");
  return displayText(field.type === "simpleField" ? field.content : field.fieldResult);
}
function getRunText(run) {
  return run.content.filter((c) => c.type === "text").map((c) => c.text).join("");
}
function isPageNumberField(field) {
  return field.fieldType === "PAGE";
}
function isTotalPagesField(field) {
  return field.fieldType === "NUMPAGES";
}
function isDateTimeField(field) {
  const dateTimeTypes = [
    "DATE",
    "TIME",
    "CREATEDATE",
    "SAVEDATE",
    "PRINTDATE",
    "EDITTIME"
  ];
  return dateTimeTypes.includes(field.fieldType);
}
function isDocPropertyField(field) {
  const docPropTypes = [
    "AUTHOR",
    "TITLE",
    "SUBJECT",
    "KEYWORDS",
    "COMMENTS",
    "FILENAME",
    "FILESIZE",
    "TEMPLATE",
    "REVNUM",
    "DOCPROPERTY",
    "DOCVARIABLE"
  ];
  return docPropTypes.includes(field.fieldType);
}
function isReferenceField(field) {
  const refTypes = ["REF", "PAGEREF", "NOTEREF"];
  return refTypes.includes(field.fieldType);
}
function isMergeField(field) {
  const mergeTypes = [
    "MERGEFIELD",
    "IF",
    "NEXT",
    "NEXTIF",
    "ASK",
    "SET"
  ];
  return mergeTypes.includes(field.fieldType);
}
function isHyperlinkField(field) {
  return field.fieldType === "HYPERLINK";
}
function isTocField(field) {
  const tocTypes = ["TOC", "TOA", "INDEX"];
  return tocTypes.includes(field.fieldType);
}
function computePageNumber(pageNumber, instruction, sectionFormat) {
  const picture = instruction ? getNumericPictureSwitch(instruction) : undefined;
  if (picture !== undefined) {
    return applyNumericPicture(pageNumber, picture);
  }
  const format = instruction ? getFormatSwitch(instruction) : undefined;
  if (!format || format.toUpperCase() === "MERGEFORMAT") {
    return formatSectionPageNumber(pageNumber, sectionFormat);
  }
  const isLowercaseSwitch = format === format.toLowerCase();
  switch (format.toUpperCase()) {
    case "ROMAN": {
      const roman = toRoman(pageNumber);
      return isLowercaseSwitch ? roman.toLowerCase() : roman;
    }
    case "ALPHABETIC": {
      const letters = toLetter(pageNumber);
      return isLowercaseSwitch ? letters.toLowerCase() : letters;
    }
    default:
      return String(pageNumber);
  }
}
var formatSectionPageNumber = (pageNumber, format) => formatOoxmlCounter(pageNumber, format);
function applyNumericPicture(value, picture) {
  const negative = value < 0;
  const digits = [...String(Math.trunc(Math.abs(value)))];
  const pictureChars = [...picture];
  const output = Array.from({ length: pictureChars.length });
  let digitIndex = digits.length - 1;
  for (let i = pictureChars.length - 1;i >= 0; i--) {
    const char = pictureChars[i];
    if (char === "0" || char === "#") {
      if (digitIndex >= 0) {
        output[i] = digits[digitIndex];
        digitIndex--;
      } else {
        output[i] = char === "0" ? "0" : "";
      }
    } else {
      output[i] = char;
    }
  }
  const overflow = digitIndex >= 0 ? digits.slice(0, digitIndex + 1).join("") : "";
  return (negative ? "-" : "") + overflow + output.join("");
}
function toRoman(num) {
  if (num <= 0 || num > 3999) {
    return String(num);
  }
  const values = [1000, 900, 500, 400, 100, 90, 50, 40, 10, 9, 5, 4, 1];
  const symbols = [
    "M",
    "CM",
    "D",
    "CD",
    "C",
    "XC",
    "L",
    "XL",
    "X",
    "IX",
    "V",
    "IV",
    "I"
  ];
  let result = "";
  let remaining = num;
  for (let i = 0;i < values.length; i++) {
    while (remaining >= values[i]) {
      result += symbols[i];
      remaining -= values[i];
    }
  }
  return result;
}
function toLetter(num) {
  if (num <= 0) {
    return String(num);
  }
  let result = "";
  let n = num;
  while (n > 0) {
    n--;
    result = String.fromCodePoint(65 + n % 26) + result;
    n = Math.floor(n / 26);
  }
  return result;
}
function formatDate(clock, format) {
  const date = zonedTime(clock);
  const months = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December"
  ];
  const shortMonths = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec"
  ];
  const days = [
    "Sunday",
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday"
  ];
  const shortDays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const pad = (n) => n.toString().padStart(2, "0");
  const hour12 = date.hour % 12 || 12;
  const ampm = date.hour >= 12 ? "PM" : "AM";
  return format.replace(/AM\/PM|am\/pm|yyyy|yy|MMMM|MMM|MM|M|dddd|ddd|dd|d|hh|h|HH|H|mm|m|ss|s/gu, (token) => {
    switch (token) {
      case "yyyy":
        return date.year.toString();
      case "yy":
        return (date.year % 100).toString().padStart(2, "0");
      case "MMMM":
        return months[date.month - 1];
      case "MMM":
        return shortMonths[date.month - 1];
      case "MM":
        return pad(date.month);
      case "M":
        return date.month.toString();
      case "dddd":
        return days[date.weekday];
      case "ddd":
        return shortDays[date.weekday];
      case "dd":
        return pad(date.day);
      case "d":
        return date.day.toString();
      case "hh":
        return pad(hour12);
      case "h":
        return hour12.toString();
      case "HH":
        return pad(date.hour);
      case "H":
        return date.hour.toString();
      case "mm":
        return pad(date.minute);
      case "m":
        return date.minute.toString();
      case "ss":
        return pad(date.second);
      case "s":
        return date.second.toString();
      case "AM/PM":
        return ampm;
      case "am/pm":
        return ampm.toLowerCase();
      default:
        return token;
    }
  });
}
function isField(item) {
  return item !== null && typeof item === "object" && "type" in item && (item.type === "simpleField" || item.type === "complexField");
}
function collectFields(content) {
  return content.filter(isField);
}
function getFieldsByType(fields, fieldType) {
  return fields.filter((f) => f.fieldType === fieldType);
}
function getPageNumberFields(fields) {
  return getFieldsByType(fields, "PAGE");
}
function getMergeFields(fields) {
  return getFieldsByType(fields, "MERGEFIELD");
}
function getMergeFieldNames(fields) {
  return getMergeFields(fields).map((f) => {
    const parsed = parseFieldInstruction(f.instruction);
    return parsed.argument;
  }).filter((name) => !!name);
}
export {
  KNOWN_FIELD_TYPES,
  collectFields,
  computePageNumber,
  createComplexFieldContext,
  finalizeComplexField,
  formatDate,
  getFieldDisplayValue,
  getFieldsByType,
  getFormatSwitch,
  getMergeFieldNames,
  getMergeFields,
  getNumericPictureSwitch,
  getPageNumberFields,
  hasMergeFormat,
  isDateTimeField,
  isDocPropertyField,
  isHyperlinkField,
  isKnownFieldType,
  isMergeField,
  isPageNumberField,
  isReferenceField,
  isTocField,
  isTotalPagesField,
  parseFieldInstruction,
  parseFieldType,
  parseSimpleField,
  resetComplexFieldContext
};
