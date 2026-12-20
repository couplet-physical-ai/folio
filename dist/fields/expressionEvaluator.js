// src/fields/expressionEvaluator.ts
import { computePageNumber } from "../docx/fieldParser.js";
import { maxOf, minOf } from "../utils/extremes.js";
var MAX_TOKENS = 256;
var MAX_DEPTH = 16;
var MAX_RANGE_CELLS = 1e4;
var MAX_MAGNITUDE = 1000000000000000;
var RESULT_PRECISION = 15;
function parseNumericText(raw) {
  if (raw === undefined)
    return;
  let text = raw.trim();
  if (text.length === 0)
    return;
  let negative = false;
  if (text.startsWith("(") && text.endsWith(")")) {
    negative = true;
    text = text.slice(1, -1).trim();
  }
  let percent = false;
  if (text.endsWith("%")) {
    percent = true;
    text = text.slice(0, -1).trim();
  }
  text = text.replace(/^[£$€¥₹₩₽₺₪₫]+/u, "").trim();
  text = text.replace(/[£$€¥₹₩₽₺₪₫]+$/u, "").trim();
  if (text.startsWith("-")) {
    negative = !negative;
    text = text.slice(1).trim();
  } else if (text.startsWith("+")) {
    text = text.slice(1).trim();
  }
  text = text.replace(/^[£$€¥₹₩₽₺₪₫]+/u, "").trim();
  if (text.length === 0)
    return;
  const normalized = /^\d{1,3}(?:,\d{3})+(?:\.\d+)?$/u.test(text) ? text.replaceAll(",", "") : text;
  if (!/^(?:\d+(?:\.\d+)?|\.\d+)$/u.test(normalized)) {
    return;
  }
  let value = Number(normalized);
  if (!Number.isFinite(value))
    return;
  if (negative)
    value = -value;
  if (percent)
    value /= 100;
  return value;
}
function applyTextFormatSwitch(value, format) {
  if (!format)
    return value;
  switch (format.toUpperCase()) {
    case "UPPER":
      return value.toUpperCase();
    case "LOWER":
      return value.toLowerCase();
    case "FIRSTCAP":
      return value.replace(/^./su, (first) => first.toUpperCase());
    case "CAPS":
      return value.replace(/(^|[\s\u00A0])(\p{L})/gu, (_, sep, ch) => `${sep}${ch.toUpperCase()}`);
    default:
      return value;
  }
}
var COMPARISONS = new Set([
  "=",
  "<>",
  "<",
  "<=",
  ">",
  ">="
]);
var SINGLE_CHAR_OPERATORS = {
  "+": "+",
  "-": "-",
  "*": "*",
  "/": "/",
  "^": "^",
  "%": "%",
  "(": "(",
  ")": ")",
  ",": ",",
  ":": ":",
  "=": "=",
  "<": "<",
  ">": ">"
};
var isComparisonToken = (op) => COMPARISONS.has(op);
var AGGREGATE_FUNCTIONS = new Set([
  "SUM",
  "AVERAGE",
  "COUNT",
  "MAX",
  "MIN",
  "PRODUCT"
]);
var isSpace = (ch) => ch === " " || ch === "\t" || ch === `
` || ch === "\r" || ch === " ";
var isDigit = (ch) => ch !== undefined && ch >= "0" && ch <= "9";
var isIdentStart = (ch) => ch !== undefined && (ch >= "A" && ch <= "Z" || ch >= "a" && ch <= "z" || ch === "_");
var isIdentPart = (ch) => isIdentStart(ch) || isDigit(ch);
function splitFormulaAndSwitches(source) {
  let bodyEnd = source.length;
  let inQuote = false;
  for (let i = 0;i < source.length; i += 1) {
    const ch = source[i];
    if (ch === '"') {
      inQuote = !inQuote;
      continue;
    }
    if (!inQuote && ch === "\\") {
      bodyEnd = i;
      break;
    }
  }
  const body = source.slice(0, bodyEnd).trim();
  const switchSource = source.slice(bodyEnd);
  const switches = parseTrailingSwitches(switchSource);
  if (switches === undefined)
    return;
  return { body, switches };
}
function parseTrailingSwitches(text) {
  const switches = [];
  let index = 0;
  while (index < text.length) {
    while (index < text.length && isSpace(text[index])) {
      index += 1;
    }
    if (index >= text.length)
      break;
    if (text[index] !== "\\")
      return;
    const sw = text[index + 1];
    if (sw === undefined || isSpace(sw))
      return;
    index += 2;
    while (index < text.length && isSpace(text[index])) {
      index += 1;
    }
    let value;
    if (text[index] === '"') {
      const close = text.indexOf('"', index + 1);
      if (close < 0)
        return;
      value = text.slice(index + 1, close);
      index = close + 1;
    } else if (index < text.length && text[index] !== "\\") {
      const start = index;
      while (index < text.length && !isSpace(text[index]) && text[index] !== "\\") {
        index += 1;
      }
      value = text.slice(start, index);
    }
    switches.push(value === undefined ? { switch: sw } : { switch: sw, value });
  }
  return switches;
}
function tokenizeFormula(body) {
  const tokens = [];
  let index = 0;
  while (index < body.length) {
    const ch = body[index];
    if (isSpace(ch)) {
      index += 1;
      continue;
    }
    if (isDigit(ch) || ch === ".") {
      let end = index;
      let sawDot = false;
      while (end < body.length) {
        const c = body[end];
        if (isDigit(c)) {
          end += 1;
        } else if (c === "." && !sawDot) {
          sawDot = true;
          end += 1;
        } else {
          break;
        }
      }
      const numText = body.slice(index, end);
      const value = Number(numText);
      if (!Number.isFinite(value))
        return;
      tokens.push({ type: "number", value });
      index = end;
    } else if (isIdentStart(ch)) {
      let end = index + 1;
      while (end < body.length && isIdentPart(body[end])) {
        end += 1;
      }
      const raw = body.slice(index, end);
      tokens.push({ type: "ident", raw, upper: raw.toUpperCase() });
      index = end;
    } else if (ch !== undefined) {
      const next = body[index + 1];
      let op;
      if (ch === "<" && next === "=")
        op = "<=";
      else if (ch === "<" && next === ">")
        op = "<>";
      else if (ch === ">" && next === "=")
        op = ">=";
      else
        op = SINGLE_CHAR_OPERATORS[ch];
      if (op === undefined)
        return;
      tokens.push({ type: "operator", value: op });
      index += op.length;
    }
    if (tokens.length > MAX_TOKENS)
      return;
  }
  return tokens;
}
var CELL_REF_RE = /^([A-Z]{1,3})([1-9]\d{0,4})$/u;
function parseA1Ref(upper) {
  const match = CELL_REF_RE.exec(upper);
  if (!match)
    return;
  const colLetters = match[1];
  const rowDigits = match[2];
  if (!colLetters || !rowDigits)
    return;
  let col = 0;
  for (const ch of colLetters) {
    col = col * 26 + (ch.charCodeAt(0) - 64);
  }
  const row = Number.parseInt(rowDigits, 10) - 1;
  return { row, col: col - 1 };
}
function resolveDirectionalValues(direction, table) {
  const values = [];
  const step = (dr, dc) => {
    let r = table.row + dr;
    let c = table.col + dc;
    let seenNumber = false;
    let steps = 0;
    while (r >= 0 && r < table.grid.length && c >= 0 && c < (table.grid[r]?.length ?? 0) && steps < MAX_RANGE_CELLS) {
      steps += 1;
      const cellText = table.grid[r]?.[c];
      const num = parseNumericText(cellText);
      if (num !== undefined) {
        values.push(num);
        seenNumber = true;
      } else if (seenNumber || cellText !== undefined && cellText.trim().length > 0) {
        break;
      }
      r += dr;
      c += dc;
    }
  };
  switch (direction) {
    case "ABOVE":
      step(-1, 0);
      break;
    case "BELOW":
      step(1, 0);
      break;
    case "LEFT":
      step(0, -1);
      break;
    case "RIGHT":
      step(0, 1);
      break;
  }
  return values;
}
function resolveRangeValues(startRef, endRef, table) {
  const rMin = Math.min(startRef.row, endRef.row);
  const rMax = Math.max(startRef.row, endRef.row);
  const cMin = Math.min(startRef.col, endRef.col);
  const cMax = Math.max(startRef.col, endRef.col);
  const area = (rMax - rMin + 1) * (cMax - cMin + 1);
  if (area > MAX_RANGE_CELLS)
    return;
  const values = [];
  for (let r = rMin;r <= rMax; r += 1) {
    const row = table.grid[r];
    if (!row)
      continue;
    for (let c = cMin;c <= cMax; c += 1) {
      const num = parseNumericText(row[c]);
      if (num !== undefined)
        values.push(num);
    }
  }
  return values;
}
var withinRange = (value) => Number.isFinite(value) && Math.abs(value) <= MAX_MAGNITUDE ? value : undefined;
var truth = (value) => value === 0 ? 0 : 1;
function compareNumbers(left, op, right) {
  const a = Number(left.toPrecision(RESULT_PRECISION));
  const b = Number(right.toPrecision(RESULT_PRECISION));
  switch (op) {
    case "=":
      return a === b;
    case "<>":
      return a !== b;
    case "<":
      return a < b;
    case "<=":
      return a <= b;
    case ">":
      return a > b;
    default:
      return a >= b;
  }
}
function lookupBookmarkNumber(name, bookmarkText) {
  const exact = bookmarkText.get(name);
  if (exact !== undefined)
    return parseNumericText(exact);
  const lower = name.toLowerCase();
  for (const [key, value] of bookmarkText) {
    if (key.toLowerCase() === lower) {
      return parseNumericText(value);
    }
  }
  return;
}
function evaluateFormulaTokens(tokens, ctx) {
  let pos = 0;
  let depth = 0;
  const isOp = (value) => {
    const t = tokens[pos];
    return t?.type === "operator" && t.value === value;
  };
  const resolveIdentifier = (raw, upper) => {
    if (upper === "TRUE")
      return 1;
    if (upper === "FALSE")
      return 0;
    if (ctx.table !== undefined) {
      const ref = parseA1Ref(upper);
      if (ref !== undefined) {
        const cellText = ctx.table.grid[ref.row]?.[ref.col];
        return parseNumericText(cellText) ?? 0;
      }
    }
    return lookupBookmarkNumber(raw, ctx.bookmarkText);
  };
  const applyScalarOrAggregate = (name, args) => {
    const [a, b, c] = args;
    switch (name) {
      case "ABS":
        return args.length === 1 && a !== undefined ? Math.abs(a) : undefined;
      case "SIGN":
        return args.length === 1 && a !== undefined ? Math.sign(a) : undefined;
      case "INT":
        return args.length === 1 && a !== undefined ? Math.trunc(a) : undefined;
      case "NOT":
        return args.length === 1 && a !== undefined ? 1 - truth(a) : undefined;
      case "AND":
        return args.length === 2 && a !== undefined && b !== undefined ? truth(a) * truth(b) : undefined;
      case "OR":
        return args.length === 2 && a !== undefined && b !== undefined ? truth(truth(a) + truth(b)) : undefined;
      case "MOD":
        return args.length === 2 && a !== undefined && b !== undefined && b !== 0 ? a % b : undefined;
      case "ROUND": {
        if (args.length !== 2 || a === undefined || b === undefined) {
          return;
        }
        const factor = 10 ** Math.trunc(b);
        if (!Number.isFinite(factor) || factor === 0)
          return;
        const sign = a < 0 ? -1 : 1;
        return sign * Math.round(Math.abs(a) * factor) / factor;
      }
      case "IF":
        if (args.length !== 3 || a === undefined || b === undefined || c === undefined) {
          return;
        }
        return a === 0 ? c : b;
      case "TRUE":
        return args.length === 0 ? 1 : undefined;
      case "FALSE":
        return args.length === 0 ? 0 : undefined;
      case "COUNT":
        return args.length;
      case "SUM":
        return args.reduce((total, v) => total + v, 0);
      case "PRODUCT":
        return args.length === 0 ? 0 : args.reduce((total, v) => total * v, 1);
      case "AVERAGE":
        return args.length === 0 ? undefined : args.reduce((total, v) => total + v, 0) / args.length;
      case "MAX":
        return args.length === 0 ? 0 : maxOf(args);
      case "MIN":
        return args.length === 0 ? 0 : minOf(args);
      default:
        return;
    }
  };
  const callFunction = (name) => {
    if (!isOp("("))
      return;
    pos += 1;
    depth += 1;
    if (depth > MAX_DEPTH)
      return;
    if (name === "DEFINED") {
      const startPos = pos;
      let parens = 1;
      while (pos < tokens.length && parens > 0) {
        if (isOp("("))
          parens += 1;
        else if (isOp(")"))
          parens -= 1;
        pos += 1;
      }
      if (parens !== 0)
        return;
      const inner = tokens.slice(startPos, pos - 1);
      depth -= 1;
      return evaluateFormulaTokens(inner, ctx) === undefined ? 0 : 1;
    }
    const args = [];
    if (!isOp(")")) {
      for (;; ) {
        const token = tokens[pos];
        const nextToken = tokens[pos + 1];
        if (AGGREGATE_FUNCTIONS.has(name) && ctx.table !== undefined && token?.type === "ident" && (token.upper === "ABOVE" || token.upper === "BELOW" || token.upper === "LEFT" || token.upper === "RIGHT") && (nextToken === undefined || nextToken.type === "operator" && (nextToken.value === "," || nextToken.value === ")"))) {
          pos += 1;
          args.push(...resolveDirectionalValues(token.upper, ctx.table));
        } else if (AGGREGATE_FUNCTIONS.has(name) && ctx.table !== undefined && token?.type === "ident" && nextToken?.type === "operator" && nextToken.value === ":" && tokens[pos + 2]?.type === "ident") {
          const endToken = tokens[pos + 2];
          const startRef = parseA1Ref(token.upper);
          const endRef = parseA1Ref(endToken.type === "ident" ? endToken.upper : "");
          if (startRef === undefined || endRef === undefined)
            return;
          const rangeVals = resolveRangeValues(startRef, endRef, ctx.table);
          if (rangeVals === undefined)
            return;
          pos += 3;
          args.push(...rangeVals);
        } else {
          const value = comparison();
          if (value === undefined)
            return;
          args.push(value);
        }
        if (isOp(",")) {
          pos += 1;
          continue;
        }
        if (!isOp(")"))
          return;
        pos += 1;
        break;
      }
    } else {
      pos += 1;
    }
    depth -= 1;
    const result = applyScalarOrAggregate(name, args);
    return result === undefined ? undefined : withinRange(result);
  };
  const primary = () => {
    const token = tokens[pos];
    if (token === undefined)
      return;
    if (token.type === "number") {
      pos += 1;
      if (isOp("%")) {
        pos += 1;
        return withinRange(token.value / 100);
      }
      return token.value;
    }
    if (token.type === "ident") {
      pos += 1;
      if (isOp("(")) {
        return callFunction(token.upper);
      }
      return resolveIdentifier(token.raw, token.upper);
    }
    if (token.value === "(") {
      pos += 1;
      depth += 1;
      if (depth > MAX_DEPTH)
        return;
      const inner = comparison();
      depth -= 1;
      if (inner === undefined || !isOp(")"))
        return;
      pos += 1;
      if (isOp("%")) {
        pos += 1;
        return withinRange(inner / 100);
      }
      return inner;
    }
    return;
  };
  const unary = () => {
    if (isOp("-")) {
      pos += 1;
      depth += 1;
      if (depth > MAX_DEPTH)
        return;
      const value = unary();
      depth -= 1;
      return value === undefined ? undefined : withinRange(-value);
    }
    if (isOp("+")) {
      pos += 1;
      depth += 1;
      if (depth > MAX_DEPTH)
        return;
      const value = unary();
      depth -= 1;
      return value;
    }
    return primary();
  };
  const power = () => {
    const base = unary();
    if (base === undefined || !isOp("^"))
      return base;
    pos += 1;
    const exp = unary();
    if (exp === undefined || isOp("^") || base === 0 && exp < 0 || base < 0 && !Number.isInteger(exp)) {
      return;
    }
    return withinRange(base ** exp);
  };
  const product = () => {
    let value = power();
    while (value !== undefined && (isOp("*") || isOp("/"))) {
      const divide = isOp("/");
      pos += 1;
      const right = power();
      value = right === undefined || divide && right === 0 ? undefined : withinRange(divide ? value / right : value * right);
    }
    return value;
  };
  const sum = () => {
    let value = product();
    while (value !== undefined && (isOp("+") || isOp("-"))) {
      const subtract = isOp("-");
      pos += 1;
      const right = product();
      value = right === undefined ? undefined : withinRange(subtract ? value - right : value + right);
    }
    return value;
  };
  const comparison = () => {
    let value = sum();
    for (;; ) {
      const token = tokens[pos];
      if (value === undefined || token?.type !== "operator" || !isComparisonToken(token.value)) {
        return value;
      }
      const op = token.value;
      pos += 1;
      const right = sum();
      if (right === undefined)
        return;
      value = compareNumbers(value, op, right) ? 1 : 0;
    }
  };
  const value = comparison();
  return pos === tokens.length ? value : undefined;
}
var MAX_FRACTION_DIGITS = 100;
function formatNumericPicture(value, picture) {
  const sections = [];
  let current = "";
  let inSingle = false;
  for (const ch of picture) {
    if (ch === "'") {
      inSingle = !inSingle;
      current += ch;
    } else if (ch === ";" && !inSingle) {
      sections.push(current);
      current = "";
    } else {
      current += ch;
    }
  }
  sections.push(current);
  const normalized = Number(value.toPrecision(RESULT_PRECISION));
  let section = sections[0] ?? "0";
  let absValue = Math.abs(normalized);
  let implicitMinus = normalized < 0;
  if (normalized < 0 && sections[1] !== undefined) {
    section = sections[1];
    implicitMinus = false;
  } else if (normalized === 0 && sections[2] !== undefined) {
    section = sections[2];
    implicitMinus = false;
  }
  let prefix = "";
  let suffix = "";
  let patternStart = -1;
  let patternEnd = -1;
  let quote = false;
  for (let i = 0;i < section.length; i += 1) {
    const ch = section[i];
    if (ch === "'") {
      quote = !quote;
      continue;
    }
    if (!quote && (ch === "0" || ch === "#" || ch === "." || ch === ",")) {
      if (patternStart === -1)
        patternStart = i;
      patternEnd = i + 1;
    }
  }
  if (patternStart === -1) {
    return section.replaceAll("'", "");
  }
  prefix = section.slice(0, patternStart).replaceAll("'", "");
  const pattern = section.slice(patternStart, patternEnd);
  suffix = section.slice(patternEnd).replaceAll("'", "");
  if (suffix.includes("%") || prefix.includes("%")) {
    absValue *= 100;
  }
  const dotIdx = pattern.indexOf(".");
  const intPattern = dotIdx === -1 ? pattern : pattern.slice(0, dotIdx);
  const fracPattern = dotIdx === -1 ? "" : pattern.slice(dotIdx + 1);
  const useGrouping = intPattern.includes(",");
  const minIntDigits = intPattern.split("").filter((c) => c === "0").length;
  const maxFracDigits = fracPattern.split("").filter((c) => c === "0" || c === "#").length;
  const minFracDigits = fracPattern.split("").filter((c) => c === "0").length;
  if (maxFracDigits > MAX_FRACTION_DIGITS)
    return;
  const scale = 10 ** maxFracDigits;
  const rounded = Math.round(Number((absValue * scale).toPrecision(RESULT_PRECISION)));
  const scaledValue = rounded / scale;
  const fixed = scaledValue.toFixed(maxFracDigits);
  const [rawInt = "0", rawFrac = ""] = fixed.split(".");
  let intPart = rawInt === "0" && minIntDigits === 0 && maxFracDigits > 0 ? "" : rawInt.padStart(minIntDigits, "0");
  if (useGrouping && intPart.length > 3) {
    const groups = [];
    for (let end = intPart.length;end > 0; end -= 3)
      groups.push(intPart.slice(Math.max(0, end - 3), end));
    intPart = groups.reverse().join(",");
  }
  let fracPart = rawFrac;
  if (maxFracDigits > minFracDigits) {
    let trimmedEnd = fracPart.length;
    while (trimmedEnd > minFracDigits && fracPart[trimmedEnd - 1] === "0") {
      trimmedEnd -= 1;
    }
    fracPart = fracPart.slice(0, trimmedEnd);
  }
  const sign = implicitMinus && rounded > 0 ? "-" : "";
  const body = fracPart.length > 0 ? `${intPart}.${fracPart}` : intPart || "0";
  return `${sign}${prefix}${body}${suffix}`;
}
function formatFormulaNumber(raw, switches) {
  const value = Number(raw.toPrecision(RESULT_PRECISION));
  const cleanZero = Object.is(value, -0) ? 0 : value;
  const picture = switches.find((s) => s.switch === "#")?.value;
  if (picture !== undefined) {
    return formatNumericPicture(cleanZero, picture);
  }
  const formatSwitch = switches.find((s) => s.switch === "*" && s.value !== undefined && s.value.toUpperCase() !== "MERGEFORMAT" && s.value.toUpperCase() !== "CHARFORMAT");
  if (formatSwitch !== undefined && Number.isInteger(cleanZero)) {
    return computePageNumber(cleanZero, {
      type: "UNKNOWN",
      raw: "",
      switches: [formatSwitch]
    });
  }
  return String(cleanZero);
}
function evaluateFormulaExpression(formulaBodyWithSwitches, ctx) {
  const split = splitFormulaAndSwitches(formulaBodyWithSwitches);
  if (split === undefined || split.body.length === 0)
    return;
  const tokens = tokenizeFormula(split.body);
  if (tokens === undefined || tokens.length === 0)
    return;
  const value = evaluateFormulaTokens(tokens, ctx);
  if (value === undefined)
    return;
  return formatFormulaNumber(value, split.switches);
}
var COMPARISON_OPS = [
  "<>",
  "<=",
  ">=",
  "=",
  "<",
  ">"
];
function matchComparisonOpAt(input, pos) {
  for (const op of COMPARISON_OPS) {
    if (input.startsWith(op, pos))
      return op;
  }
  return;
}
function tokenizeConditionalArgs(input) {
  const args = [];
  let index = 0;
  let switchStart = -1;
  while (index < input.length) {
    while (index < input.length && isSpace(input[index])) {
      index += 1;
    }
    if (index >= input.length)
      break;
    if (input[index] === "\\") {
      switchStart = index;
      break;
    }
    if (input[index] === '"') {
      index += 1;
      let value = "";
      let closed = false;
      while (index < input.length) {
        const ch = input[index];
        if (ch === "\\" && input[index + 1] === '"') {
          value += '"';
          index += 2;
          continue;
        }
        if (ch === '"') {
          index += 1;
          closed = true;
          break;
        }
        value += ch;
        index += 1;
      }
      if (!closed)
        return;
      args.push(value);
      continue;
    }
    const matchedOp = matchComparisonOpAt(input, index);
    if (matchedOp !== undefined) {
      args.push(matchedOp);
      index += matchedOp.length;
      continue;
    }
    let end = index;
    while (end < input.length && !isSpace(input[end]) && input[end] !== '"' && input[end] !== "\\" && matchComparisonOpAt(input, end) === undefined) {
      end += 1;
    }
    if (end === index)
      return;
    args.push(input.slice(index, end));
    index = end;
  }
  const switches = switchStart === -1 ? [] : parseTrailingSwitches(input.slice(switchStart)) ?? [];
  return { args, switches };
}
var MAX_WILDCARD_STEPS = 65536;
function wildcardMatch(text, pattern) {
  if (!pattern.includes("*") && !pattern.includes("?"))
    return text === pattern;
  if (text.length + pattern.length > MAX_WILDCARD_STEPS)
    return;
  const input = Array.from(text);
  const tokens = Array.from(pattern);
  let i = 0;
  let j = 0;
  let star = -1;
  let retry = 0;
  let steps = 0;
  while (i < input.length) {
    if (++steps > MAX_WILDCARD_STEPS)
      return;
    if (tokens[j] === "*") {
      star = j++;
      retry = i;
    } else if (tokens[j] === "?" || tokens[j] === input[i]) {
      i += 1;
      j += 1;
    } else if (star >= 0) {
      j = star + 1;
      i = ++retry;
    } else
      return false;
  }
  while (tokens[j] === "*")
    j += 1;
  return j === tokens.length;
}
function evaluateComparison(left, op, right) {
  const leftNum = parseNumericText(left);
  const rightNum = parseNumericText(right);
  if (leftNum !== undefined && rightNum !== undefined) {
    return compareNumbers(leftNum, op, rightNum);
  }
  switch (op) {
    case "=":
    case "<>": {
      const match = wildcardMatch(left, right);
      if (match === undefined)
        return;
      return op === "=" ? match : !match;
    }
    case "<":
      return left < right;
    case "<=":
      return left <= right;
    case ">":
      return left > right;
    default:
      return left >= right;
  }
}
var isComparisonOp = (token) => token !== undefined && COMPARISON_OPS.includes(token);
function evaluateCompareField(body) {
  const parsed = tokenizeConditionalArgs(body);
  if (parsed === undefined || parsed.args.length < 3)
    return;
  const [left, op, right] = parsed.args;
  if (left === undefined || !isComparisonOp(op) || right === undefined) {
    return;
  }
  const match = evaluateComparison(left, op, right);
  if (match === undefined)
    return;
  return match ? "1" : "0";
}
function evaluateIfField(body) {
  const parsed = tokenizeConditionalArgs(body);
  if (parsed === undefined || parsed.args.length < 4)
    return;
  const [left, op, right, trueText, falseText = ""] = parsed.args;
  if (left === undefined || !isComparisonOp(op) || right === undefined || trueText === undefined) {
    return;
  }
  const match = evaluateComparison(left, op, right);
  if (match === undefined)
    return;
  const selected = match ? trueText : falseText;
  const formatSwitch = parsed.switches.find((s) => s.switch === "*" && s.value !== undefined && s.value.toUpperCase() !== "MERGEFORMAT" && s.value.toUpperCase() !== "CHARFORMAT")?.value;
  return applyTextFormatSwitch(selected, formatSwitch);
}
export {
  applyTextFormatSwitch,
  evaluateCompareField,
  evaluateFormulaExpression,
  evaluateIfField,
  parseNumericText
};
