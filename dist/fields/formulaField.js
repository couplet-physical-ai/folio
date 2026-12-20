// src/fields/formulaField.ts
import { computePageNumber, parseFieldInstruction } from "../docx/fieldParser.js";
import { maxOf, minOf } from "../utils/extremes.js";
var MAX_TOKENS = 64;
var MAX_DEPTH = 8;
var MAX_OPERANDS = 8;
var MAX_MAGNITUDE = 1000000000000000;
var MAX_PICTURE_CHARS = 32;
var MAX_CONSTANT_DIGITS = 15;
var RESULT_PRECISION = 15;
var FUNCTIONS = [
  "ABS",
  "AND",
  "AVERAGE",
  "COUNT",
  "IF",
  "MAX",
  "MIN",
  "NOT",
  "OR",
  "PRODUCT",
  "SIGN",
  "SUM"
];
var FUNCTION_NAMES = new Set(FUNCTIONS);
var isFormulaFunction = (name) => FUNCTION_NAMES.has(name);
function fieldFormulaFromCode(runs) {
  const parts = [];
  let depth = 0;
  let nestedInCode = false;
  let nestedInstruction = "";
  const closeNestedCode = () => {
    parts.push({ kind: "field", instruction: nestedInstruction });
    nestedInCode = false;
  };
  for (const run of runs) {
    for (const content of run.content) {
      if (content.type === "fieldChar") {
        if (content.charType === "begin") {
          depth += 1;
          if (depth > 1) {
            return;
          }
          nestedInCode = true;
          nestedInstruction = "";
        } else if (depth === 0) {
          return;
        } else {
          if (nestedInCode) {
            closeNestedCode();
          }
          if (content.charType === "end") {
            depth -= 1;
          }
        }
        continue;
      }
      if (depth === 1) {
        if (nestedInCode && content.type === "instrText") {
          nestedInstruction += content.text;
        }
        continue;
      }
      if (content.type !== "instrText") {
        return;
      }
      const last = parts.at(-1);
      if (last?.kind === "text") {
        last.text += content.text;
      } else {
        parts.push({ kind: "text", text: content.text });
      }
    }
  }
  return depth === 0 ? parts : undefined;
}
var isSpace = (char) => char === " " || char === "\t" || char === `
` || char === "\r" || char === " ";
var isDigit = (char) => char !== undefined && char >= "0" && char <= "9";
var isLetter = (char) => char !== undefined && (char >= "A" && char <= "Z" || char >= "a" && char <= "z");
function readConstant(source, start) {
  let end = start;
  let digits = 0;
  let point = false;
  for (;; ) {
    const char = source[end];
    if (isDigit(char)) {
      digits += 1;
    } else if (char === "." && !point) {
      point = true;
    } else {
      break;
    }
    end += 1;
    if (digits > MAX_CONSTANT_DIGITS) {
      return;
    }
  }
  if (digits === 0 || source[end] === ".") {
    return;
  }
  return { value: Number(source.slice(start, end)), end };
}
function tokenize(parts) {
  const tokens = [];
  let seenEquals = false;
  let switches;
  for (const part of parts) {
    if (part.kind === "field") {
      if (!seenEquals || switches !== undefined) {
        return;
      }
      tokens.push({ type: "operand", instruction: part.instruction });
      if (tokens.length > MAX_TOKENS) {
        return;
      }
      continue;
    }
    if (switches !== undefined) {
      switches += part.text;
      continue;
    }
    const source = part.text;
    let index = 0;
    while (index < source.length) {
      const char = source[index];
      if (isSpace(char)) {
        index += 1;
        continue;
      }
      if (!seenEquals) {
        if (char !== "=") {
          return;
        }
        seenEquals = true;
        index += 1;
        continue;
      }
      if (char === "\\") {
        switches = source.slice(index);
        break;
      }
      if (isDigit(char) || char === ".") {
        const constant = readConstant(source, index);
        if (constant === undefined) {
          return;
        }
        tokens.push({ type: "number", value: constant.value });
        index = constant.end;
      } else if (isLetter(char)) {
        let end = index;
        while (isLetter(source[end]) && end - index <= 8) {
          end += 1;
        }
        const name = source.slice(index, end).toUpperCase();
        let open = end;
        while (open < source.length && isSpace(source[open])) {
          open += 1;
        }
        if (!isFormulaFunction(name) || source[open] !== "(") {
          return;
        }
        tokens.push({ type: "function", name });
        index = end;
      } else {
        const next = source[index + 1];
        let operator;
        if (char === "<" && (next === "=" || next === ">")) {
          operator = next === "=" ? "<=" : "<>";
        } else if (char === ">" && next === "=") {
          operator = ">=";
        } else if ("+-*/^(),=<>".includes(char)) {
          operator = char;
        } else {
          return;
        }
        tokens.push({ type: "operator", value: operator });
        index += operator.length;
      }
      if (tokens.length > MAX_TOKENS) {
        return;
      }
    }
  }
  return seenEquals ? { tokens, switches: switches ?? "" } : undefined;
}
var NUMERIC_FORMATS = new Set([
  "ARABIC",
  "MERGEFORMAT",
  "CHARFORMAT"
]);
function operandValue(instruction, ctx) {
  const parsed = parseFieldInstruction(instruction);
  if (parsed.argument !== undefined) {
    return;
  }
  let arabic = false;
  for (const fieldSwitch of parsed.switches) {
    const format = fieldSwitch.value?.toUpperCase();
    if (fieldSwitch.switch !== "*" || format === undefined || !NUMERIC_FORMATS.has(format)) {
      return;
    }
    arabic ||= format === "ARABIC";
  }
  switch (parsed.type) {
    case "PAGE":
      return arabic || ctx.pageNumberFormat === undefined || ctx.pageNumberFormat === "decimal" ? ctx.pageNumber : undefined;
    case "NUMPAGES":
      return ctx.totalPages;
    case "SECTIONPAGES":
      return ctx.sectionPages;
    default:
      return;
  }
}
var withinRange = (value) => Number.isFinite(value) && Math.abs(value) <= MAX_MAGNITUDE ? value : undefined;
var COMPARISONS = new Set([
  "=",
  "<>",
  "<",
  "<=",
  ">",
  ">="
]);
function compare(left, operator, right) {
  switch (operator) {
    case "=":
      return left === right;
    case "<>":
      return left !== right;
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
var truth = (value) => value === 0 ? 0 : 1;
function applyFunction(name, args) {
  const [first, second, third] = args;
  const arity = (count) => args.length === count;
  switch (name) {
    case "ABS":
      return arity(1) && first !== undefined ? Math.abs(first) : undefined;
    case "SIGN":
      return arity(1) && first !== undefined ? Math.sign(first) : undefined;
    case "NOT":
      return arity(1) && first !== undefined ? 1 - truth(first) : undefined;
    case "AND":
      return arity(2) && first !== undefined && second !== undefined ? truth(first) * truth(second) : undefined;
    case "OR":
      return arity(2) && first !== undefined && second !== undefined ? truth(truth(first) + truth(second)) : undefined;
    case "IF":
      if (!arity(3) || first === undefined || second === undefined || third === undefined) {
        return;
      }
      return first === 0 ? third : second;
    case "COUNT":
      return args.length;
    case "SUM":
      return args.reduce((total, value) => total + value, 0);
    case "PRODUCT":
      return args.reduce((total, value) => total * value, 1);
    case "AVERAGE":
      return args.reduce((total, value) => total + value, 0) / args.length;
    case "MAX":
      return maxOf(args);
    case "MIN":
      return minOf(args);
    default: {
      const exhaustive = name;
      return exhaustive;
    }
  }
}
function evaluateTokens(tokens, ctx) {
  let position = 0;
  let depth = 0;
  const operatorAt = (value) => {
    const token = tokens[position];
    return token?.type === "operator" && token.value === value;
  };
  const primary = () => {
    const token = tokens[position];
    position += 1;
    if (token === undefined) {
      return;
    }
    if (token.type === "number") {
      return token.value;
    }
    if (token.type === "operand") {
      return operandValue(token.instruction, ctx);
    }
    if (token.type === "function") {
      return call(token.name);
    }
    if (token.value !== "(") {
      return;
    }
    depth += 1;
    if (depth > MAX_DEPTH) {
      return;
    }
    const inner = comparison();
    depth -= 1;
    if (inner === undefined || !operatorAt(")")) {
      return;
    }
    position += 1;
    return inner;
  };
  const call = (name) => {
    if (!operatorAt("(")) {
      return;
    }
    position += 1;
    depth += 1;
    if (depth > MAX_DEPTH) {
      return;
    }
    const args = [];
    for (;; ) {
      const argument = comparison();
      if (argument === undefined) {
        return;
      }
      args.push(argument);
      if (operatorAt(",")) {
        position += 1;
        continue;
      }
      if (!operatorAt(")")) {
        return;
      }
      position += 1;
      break;
    }
    depth -= 1;
    const value = applyFunction(name, args);
    return value === undefined ? undefined : withinRange(value);
  };
  const unary = () => {
    if (!operatorAt("-")) {
      return primary();
    }
    position += 1;
    depth += 1;
    if (depth > MAX_DEPTH) {
      return;
    }
    const operand = unary();
    depth -= 1;
    return operand === undefined ? undefined : withinRange(-operand);
  };
  const power = () => {
    const base = unary();
    if (base === undefined || !operatorAt("^")) {
      return base;
    }
    position += 1;
    const exponent = unary();
    if (exponent === undefined || operatorAt("^") || base === 0 && exponent < 0 || base < 0 && !Number.isInteger(exponent)) {
      return;
    }
    return withinRange(base ** exponent);
  };
  const product = () => {
    let value = power();
    while (value !== undefined && (operatorAt("*") || operatorAt("/"))) {
      const divide = operatorAt("/");
      position += 1;
      const right = power();
      value = right === undefined || divide && right === 0 ? undefined : withinRange(divide ? value / right : value * right);
    }
    return value;
  };
  const sum = () => {
    let value = product();
    while (value !== undefined && (operatorAt("+") || operatorAt("-"))) {
      const subtract = operatorAt("-");
      position += 1;
      const right = product();
      value = right === undefined ? undefined : withinRange(subtract ? value - right : value + right);
    }
    return value;
  };
  const comparison = () => {
    let value = sum();
    for (;; ) {
      const token = tokens[position];
      if (value === undefined || token?.type !== "operator" || !COMPARISONS.has(token.value)) {
        return value;
      }
      position += 1;
      const right = sum();
      if (right === undefined) {
        return;
      }
      value = Number(compare(Number(value.toPrecision(RESULT_PRECISION)), token.value, Number(right.toPrecision(RESULT_PRECISION))));
    }
  };
  const value = comparison();
  return position === tokens.length ? value : undefined;
}
function readResultSwitches(text) {
  const switches = [];
  let index = 0;
  for (;; ) {
    while (index < text.length && isSpace(text[index])) {
      index += 1;
    }
    if (index >= text.length) {
      break;
    }
    const name = text[index + 1];
    if (text[index] !== "\\" || name !== "*" && name !== "#") {
      return;
    }
    index += 2;
    while (index < text.length && isSpace(text[index])) {
      index += 1;
    }
    let value;
    if (text[index] === '"') {
      const close = text.indexOf('"', index + 1);
      if (close < 0) {
        return;
      }
      value = text.slice(index + 1, close);
      index = close + 1;
    } else {
      const start = index;
      while (index < text.length && !isSpace(text[index])) {
        index += 1;
      }
      value = text.slice(start, index);
    }
    if (value.length === 0) {
      return;
    }
    switches.push({ switch: name, value });
  }
  const formats = switches.filter((entry) => entry.switch === "*" && entry.value?.toUpperCase() !== "MERGEFORMAT" && entry.value?.toUpperCase() !== "CHARFORMAT");
  const pictures = switches.filter((entry) => entry.switch === "#");
  if (formats.length + pictures.length > 1) {
    return;
  }
  const picture = pictures[0]?.value;
  if (picture !== undefined && (picture.length > MAX_PICTURE_CHARS || !NUMBER_PICTURE.test(picture))) {
    return;
  }
  return [...formats, ...pictures];
}
var NUMBER_PICTURE = /^([0#]+)(?:\.(0+))?$/u;
function scaledHalfAwayFromZero(value, decimals) {
  const scaled = Number((Math.abs(value) * 10 ** decimals).toPrecision(RESULT_PRECISION));
  return Math.round(scaled);
}
function formatPicture(value, picture) {
  const match = NUMBER_PICTURE.exec(picture);
  const integerPicture = match?.[1];
  if (integerPicture === undefined) {
    return;
  }
  const decimals = match?.[2]?.length ?? 0;
  const scaled = scaledHalfAwayFromZero(value, decimals);
  if (!Number.isSafeInteger(scaled)) {
    return;
  }
  const unit = 10 ** decimals;
  const whole = Math.trunc(scaled / unit);
  const integer = computePageNumber(whole, {
    type: "UNKNOWN",
    raw: "",
    switches: [{ switch: "#", value: integerPicture }]
  });
  const fraction = decimals === 0 ? "" : `.${String(scaled - whole * unit).padStart(decimals, "0")}`;
  return `${value < 0 && scaled > 0 ? "-" : ""}${integer}${fraction}`;
}
var RESULT_FORMATS = new Set([
  "ARABIC",
  "ROMAN",
  "ALPHABETIC"
]);
function formatResult(raw, switches) {
  const value = Number(raw.toPrecision(RESULT_PRECISION));
  const only = switches[0];
  if (only?.switch === "#") {
    return only.value === undefined ? undefined : formatPicture(value, only.value);
  }
  if (!Number.isInteger(value)) {
    return;
  }
  if (only === undefined) {
    return String(value);
  }
  const format = only.value?.toUpperCase();
  if (format !== undefined && !RESULT_FORMATS.has(format)) {
    return;
  }
  const minimum = format === "ROMAN" || format === "ALPHABETIC" ? 1 : 0;
  if (value < minimum) {
    return;
  }
  return computePageNumber(value, {
    type: "UNKNOWN",
    raw: "",
    switches: [only]
  });
}
function evaluateFieldFormula(parts, ctx) {
  const tokenized = tokenize(parts);
  if (tokenized === undefined) {
    return;
  }
  const operands = tokenized.tokens.filter((token) => token.type === "operand").length;
  if (operands === 0 || operands > MAX_OPERANDS) {
    return;
  }
  const switches = readResultSwitches(tokenized.switches);
  if (switches === undefined) {
    return;
  }
  const value = evaluateTokens(tokenized.tokens, ctx);
  return value === undefined ? undefined : formatResult(value, switches);
}
export {
  evaluateFieldFormula,
  fieldFormulaFromCode
};
