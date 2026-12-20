// src/i18n/localeMessages.ts
import { CATALOG_SHAPE } from "./catalogShape.gen.js";
var localeMessages = (values) => {
  let next = 0;
  const build = (shape) => {
    const built = {};
    for (const key of Object.keys(shape)) {
      const value = shape[key];
      if (value === 0) {
        const string = values[next];
        if (string === undefined)
          throw new Error("A locale catalog lacks a string.");
        built[key] = string;
        next += 1;
      } else if (value !== undefined) {
        built[key] = build(value);
      }
    }
    return built;
  };
  const messages = build(CATALOG_SHAPE);
  if (next !== values.length)
    throw new Error("A locale catalog holds more strings than the English one.");
  return messages;
};
export {
  localeMessages
};
