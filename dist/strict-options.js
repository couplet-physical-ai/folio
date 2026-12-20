// src/strict-options.ts
import { panic, TaggedError } from "better-result";
var isPlainObject = (value) => typeof value === "object" && value !== null && !Array.isArray(value);
var findUnexpectedKey = (value, allowedKeys) => Object.keys(value).find((key) => !allowedKeys.includes(key));
var InvalidFolioOptionsErrorBase = TaggedError("InvalidFolioOptionsError");

class InvalidFolioOptionsError extends InvalidFolioOptionsErrorBase {
}
var requiredOption = (rule) => ({ presence: "required", rule });
var optionalOption = (rule) => ({ presence: "optional", rule });
var valueRule = (expected, accepts) => ({ kind: "value", expected, accepts });
var objectRule = (fields) => ({
  kind: "object",
  fields
});
var memberRule = (domain) => {
  const members = Object.keys(domain);
  return valueRule(members.map((member) => JSON.stringify(member)).join(" or "), (value) => typeof value === "string" && Object.hasOwn(domain, value));
};
var STRING_OPTION_RULE = valueRule("a string", (value) => typeof value === "string");
var BOOLEAN_OPTION_RULE = valueRule("a boolean", (value) => typeof value === "boolean");
var refuse = (entry, { path, reason }) => {
  throw new InvalidFolioOptionsError({
    message: `Invalid ${entry} options at ${path}: ${reason}.`,
    entry,
    path,
    reason
  });
};
var assertFields = ({
  spec,
  fields,
  value,
  path
}) => {
  if (!isPlainObject(value))
    return refuse(spec.entry, { path, reason: "expected an object" });
  const allowedKeys = Object.keys(fields);
  const unexpected = findUnexpectedKey(value, allowedKeys);
  if (unexpected !== undefined) {
    const misplaced = path === "$" ? spec.misplaced?.[unexpected] : undefined;
    return refuse(spec.entry, {
      path: `${path}.${unexpected}`,
      reason: `unexpected property; ${misplaced ?? `expected only ${allowedKeys.join(", ")}`}`
    });
  }
  for (const [key, { presence, rule }] of Object.entries(fields)) {
    const fieldPath = `${path}.${key}`;
    const candidate = value[key];
    if (candidate === undefined) {
      if (presence === "required")
        refuse(spec.entry, {
          path: fieldPath,
          reason: `required; expected ${describeRule(rule)}`
        });
      continue;
    }
    switch (rule.kind) {
      case "value":
        if (!rule.accepts(candidate))
          refuse(spec.entry, {
            path: fieldPath,
            reason: `expected ${rule.expected}`
          });
        break;
      case "object":
        assertFields({
          spec,
          fields: rule.fields,
          value: candidate,
          path: fieldPath
        });
        break;
      default: {
        const unreachable = rule;
        panic("Unknown option rule", { rule: unreachable });
      }
    }
  }
  return value;
};
var describeRule = (rule) => {
  switch (rule.kind) {
    case "value":
      return rule.expected;
    case "object":
      return `an object with ${Object.keys(rule.fields).join(", ")}`;
    default: {
      const unreachable = rule;
      return panic("Unknown option rule", { rule: unreachable });
    }
  }
};
var assertFolioOptions = (spec, value) => {
  const checked = assertFields({ spec, fields: spec.fields, value, path: "$" });
  const refusal = spec.refine?.(checked);
  if (refusal)
    refuse(spec.entry, refusal);
};
export {
  BOOLEAN_OPTION_RULE,
  InvalidFolioOptionsError,
  STRING_OPTION_RULE,
  assertFolioOptions,
  findUnexpectedKey,
  isPlainObject,
  memberRule,
  objectRule,
  optionalOption,
  requiredOption,
  valueRule
};
