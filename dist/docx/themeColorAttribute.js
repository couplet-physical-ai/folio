// src/docx/themeColorAttribute.ts
import {
  PARSE_WARNING_CODES,
  readThemeColor
} from "@stll/docx-core/model";
var parseThemeColorAttribute = ({
  raw,
  element,
  context
}) => {
  const value = readThemeColor(raw);
  if (value !== undefined && typeof value !== "string") {
    context?.warn({
      code: PARSE_WARNING_CODES.unrecognisedThemeColor,
      value: value.raw,
      ...element === undefined ? {} : { element }
    });
  }
  return value;
};
export {
  parseThemeColorAttribute
};
