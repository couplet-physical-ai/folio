// src/prosemirror/conversion/markInterner.ts
import { panic } from "better-result";
var sameLeaf = (left, right) => left === right && Object.is(left, right);
var sameAttrValue = (left, right) => {
  if (sameLeaf(left, right)) {
    return true;
  }
  if (typeof left !== "object" || typeof right !== "object" || left === null || right === null) {
    return false;
  }
  if (Object.getPrototypeOf(left) !== Object.getPrototypeOf(right)) {
    return false;
  }
  if (Array.isArray(left)) {
    if (!Array.isArray(right) || left.length !== right.length) {
      return false;
    }
    for (let index = 0;index < left.length; index += 1) {
      if (index in left !== index in right || !sameAttrValue(left[index], right[index])) {
        return false;
      }
    }
    return true;
  }
  const leftKeys = Object.keys(left);
  const rightKeys = Object.keys(right);
  return leftKeys.length === rightKeys.length && leftKeys.every((key, index) => key === rightKeys[index] && sameAttrValue(Reflect.get(left, key), Reflect.get(right, key)));
};
var internedMark = (type, attrs) => {
  const mark = type.create(attrs);
  const nonDefault = new Set;
  for (const [name, spec] of Object.entries(type.spec.attrs ?? {})) {
    if (!sameLeaf(mark.attrs[name], spec.default)) {
      nonDefault.add(name);
    }
  }
  return { mark, nonDefault };
};
var matchesInterned = (type, attrs, { mark, nonDefault }) => {
  const specs = type.spec.attrs ?? {};
  let covered = 0;
  for (const name in attrs) {
    const given = attrs[name];
    if (given === undefined || !Object.hasOwn(specs, name)) {
      continue;
    }
    if (!sameAttrValue(given, mark.attrs[name])) {
      return false;
    }
    if (nonDefault.has(name)) {
      covered += 1;
    }
  }
  return covered === nonDefault.size;
};
var createMarkInterner = (schema) => {
  const marksByType = new Map;
  return (typeName, attrs) => {
    const type = schema.marks[typeName];
    if (type === undefined) {
      panic(`Unknown mark type ${typeName}.`);
    }
    let marks = marksByType.get(type);
    if (marks === undefined) {
      marks = new Map;
      marksByType.set(type, marks);
    }
    const key = JSON.stringify(attrs ?? null);
    const cached = marks.get(key);
    if (cached === undefined) {
      const interned = internedMark(type, attrs);
      marks.set(key, interned);
      return interned.mark;
    }
    return matchesInterned(type, attrs, cached) ? cached.mark : type.create(attrs);
  };
};
export {
  createMarkInterner
};
