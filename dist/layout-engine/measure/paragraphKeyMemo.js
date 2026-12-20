// src/layout-engine/measure/paragraphKeyMemo.ts
import { documentFontFactsCacheIdentity } from "../../fonts/documentFontFacts.js";
var POSITION_FIELDS = new Set(["pmStart", "pmEnd"]);
var NO_FIELDS = new Set;
var isPlainObject = (value) => typeof value === "object" && value !== null && Object.getPrototypeOf(value) === Object.prototype;

class Nested {
  fields;
  constructor(fields) {
    this.fields = fields;
  }
}
var nestedOf = (value) => {
  const fields = [];
  for (const name of Object.keys(value))
    fields.push(name, value[name]);
  return new Nested(fields);
};
var fieldsOf = (record, skip) => {
  const fields = [];
  for (const name of Object.keys(record)) {
    if (skip.has(name))
      continue;
    const value = record[name];
    fields.push(name, isPlainObject(value) ? nestedOf(value) : value);
  }
  return fields;
};
var countFields = (record, skip) => {
  let count = 0;
  for (const name of Object.keys(record))
    if (!skip.has(name))
      count += 1;
  return count;
};
var holds = (record, fields, skip) => {
  if (countFields(record, skip) * 2 !== fields.length)
    return false;
  for (let at = 0;at < fields.length; at += 2) {
    const value = record[fields[at]];
    const recorded = fields[at + 1];
    if (!(recorded instanceof Nested)) {
      if (value !== recorded)
        return false;
      continue;
    }
    if (!isPlainObject(value))
      return false;
    const nested = recorded.fields;
    if (Object.keys(value).length * 2 !== nested.length)
      return false;
    for (let index = 0;index < nested.length; index += 2)
      if (value[nested[index]] !== nested[index + 1])
        return false;
  }
  return true;
};
var factIdentitiesOf = (block) => {
  const identities = [factIdentity(block.attrs?.documentFontFacts)];
  for (const run of block.runs)
    if ("documentFontFacts" in run)
      identities.push(factIdentity(run.documentFontFacts));
  return identities;
};
var factIdentity = (facts) => documentFontFactsCacheIdentity(facts);
var record = (block, key, generation) => ({
  key,
  generation,
  attrs: block.attrs === undefined ? undefined : fieldsOf(block.attrs, NO_FIELDS),
  runs: block.runs.map((run) => fieldsOf(run, POSITION_FIELDS)),
  factIdentities: factIdentitiesOf(block)
});
var stillHolds = (recorded, block, generation) => {
  if (recorded.generation !== generation)
    return false;
  if (recorded.runs.length !== block.runs.length)
    return false;
  if (recorded.attrs === undefined !== (block.attrs === undefined))
    return false;
  if (recorded.attrs !== undefined && !holds(block.attrs, recorded.attrs, NO_FIELDS))
    return false;
  for (const [index, run] of block.runs.entries()) {
    const fields = recorded.runs[index];
    if (!fields || !holds(run, fields, POSITION_FIELDS))
      return false;
  }
  const identities = factIdentitiesOf(block);
  return identities.length === recorded.factIdentities.length && identities.every((identity, index) => identity === recorded.factIdentities[index]);
};
var origins = new WeakMap;
var keys = new WeakMap;
var noteParagraphOrigin = (block, origin) => {
  origins.set(block, origin);
};
var memoizedParagraphKey = (block, generation, compute) => {
  const own = keys.get(block);
  if (own && stillHolds(own, block, generation))
    return own.key;
  const origin = origins.get(block);
  const moved = origin === undefined ? undefined : keys.get(origin);
  if (moved && stillHolds(moved, block, generation)) {
    keys.set(block, moved);
    return moved.key;
  }
  const key = compute(block);
  const recorded = record(block, key, generation);
  keys.set(block, recorded);
  if (origin !== undefined)
    keys.set(origin, recorded);
  return key;
};
export {
  memoizedParagraphKey,
  noteParagraphOrigin
};
