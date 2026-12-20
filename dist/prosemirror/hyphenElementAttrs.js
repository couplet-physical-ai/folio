// src/prosemirror/hyphenElementAttrs.ts
import { panic } from "better-result";
var readHyphenElementMarkAttrs = (mark) => {
  const id = mark.attrs["id"];
  if (mark.type.name !== "hyphenElement") {
    return {
      ok: false,
      issues: [
        {
          path: "mark.type.name",
          message: `Expected hyphenElement, got ${mark.type.name}.`
        }
      ]
    };
  }
  if (typeof id !== "number" || !Number.isSafeInteger(id) || id < 0) {
    return {
      ok: false,
      issues: [
        {
          path: "hyphenElement.attrs.id",
          message: "Expected a non-negative safe integer."
        }
      ]
    };
  }
  return { ok: true, value: { id } };
};
var expectHyphenElementMarkAttrs = (mark) => {
  const result = readHyphenElementMarkAttrs(mark);
  if (!result.ok) {
    const details = result.issues.map((issue) => `${issue.path}: ${issue.message}`).join(`
`);
    panic(`Invalid ProseMirror hyphen element attrs:
${details}`);
  }
  return result.value;
};
export {
  expectHyphenElementMarkAttrs,
  readHyphenElementMarkAttrs
};
