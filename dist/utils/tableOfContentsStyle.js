// src/utils/tableOfContentsStyle.ts
import { normalizeStyleName } from "../docx/builtInStyles.js";
var TABLE_OF_CONTENTS_STYLE_ID = /^TOC(?<level>\d*)$/iu;
var TABLE_OF_CONTENTS_STYLE_NAME = /^toc(?<level>\d+)$/u;
var parsedLevel = (match) => {
  if (!match) {
    return;
  }
  const rawLevel = match.groups?.["level"];
  if (rawLevel === "") {
    return 1;
  }
  const level = Number(rawLevel);
  return Number.isSafeInteger(level) && level > 0 ? level : undefined;
};
var tableOfContentsStyleLevel = ({
  styleId,
  styleName
}) => parsedLevel(TABLE_OF_CONTENTS_STYLE_ID.exec(styleId ?? "")) ?? parsedLevel(TABLE_OF_CONTENTS_STYLE_NAME.exec(normalizeStyleName(styleName ?? "")));
export {
  tableOfContentsStyleLevel
};
