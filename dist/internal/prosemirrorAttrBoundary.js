// src/internal/prosemirrorAttrBoundary.ts
import { panic } from "better-result";
var attrsRecord = (attrs) => {
  if (isRecord(attrs)) {
    return attrs;
  }
  return {};
};
var isRecord = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
var attrsResult = (attrs, issues) => {
  if (issues.length > 0) {
    return { ok: false, issues };
  }
  let normalizedAttrs;
  return {
    ok: true,
    get value() {
      if (normalizedAttrs !== undefined) {
        return normalizedAttrs;
      }
      const presentAttrs = {};
      for (const key in attrs) {
        if (!Object.hasOwn(attrs, key)) {
          continue;
        }
        const value = attrs[key];
        if (value !== null) {
          presentAttrs[key] = value;
        }
      }
      normalizedAttrs = presentAttrs;
      return normalizedAttrs;
    },
    set value(value) {
      normalizedAttrs = value;
    }
  };
};
var expectAttrs = (result, label) => {
  if (result.ok) {
    return result.value;
  }
  const details = result.issues.map((issue) => `${issue.path}: ${issue.message}`).join(`
`);
  panic(`Invalid ProseMirror ${label}:
${details}`);
};
function expectCachedNodeAttrs(node, cache, reader, label) {
  const cached = cache.get(node);
  if (cached) {
    return cached;
  }
  const value = expectAttrs(reader(node), label);
  cache.set(node, value);
  return value;
}
var expectNodeType = (node, expected, issues) => {
  if (node.type.name !== expected) {
    issues.push({
      path: "node.type.name",
      message: `Expected ${expected}, got ${node.type.name}.`
    });
  }
};
export {
  attrsRecord,
  attrsResult,
  expectAttrs,
  expectCachedNodeAttrs,
  expectNodeType,
  isRecord
};
