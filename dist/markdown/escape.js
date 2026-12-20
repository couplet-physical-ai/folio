// src/markdown/escape.ts
import { itemBefore } from "../utils/listItems.js";
function escapeInline(text) {
  let out = text.replace(/(?<ch>[\\`*[\]~])/gu, "\\$<ch>");
  out = out.replace(/(?<![\p{L}\p{N}])_|_(?![\p{L}\p{N}])/gu, "\\_");
  out = out.replace(/<(?<tag>\/?[A-Za-z][\w-]*)(?=[\s/>]|$)/gu, "\\<$<tag>");
  out = out.replace(/<$/u, "\\<");
  return out;
}
function escapeTableCell(text) {
  return inlineBreaksToHtml(text.replace(/\|/gu, "&#124;"));
}
var TWO_SPACE_BREAK = `  
`;
var BACKSLASH_BREAK = "\\\n";
var BLANK_REFERENCES = { " ": "&#32;", "\t": "&#9;" };
var blankReferences = (blanks) => blanks.replace(/[ \t]/gu, (blank) => BLANK_REFERENCES[blank] ?? blank);
var PARAGRAPH_BREAK = `

`;
var protectBreakBlanks = (text) => text.split(PARAGRAPH_BREAK).map(protectLineBlanks).join(PARAGRAPH_BREAK);
var protectLineBlanks = (text) => {
  const lines = text.split(TWO_SPACE_BREAK);
  while (lines.length > 1 && /^[ \t]*$/u.test(lines.at(-1) ?? ""))
    lines.pop();
  let out = "";
  lines.forEach((line, index) => {
    const last = index === lines.length - 1;
    const leading = /^[ \t]*/u.exec(line)?.[0] ?? "";
    const start = index > 0 || leading.length < line.length && (leading.includes("\t") || leading.length >= 2) ? leading.length : 0;
    const end = last ? line.length : line.length - (/[ \t]*$/u.exec(line)?.[0].length ?? 0);
    out += end <= start ? blankReferences(line) : blankReferences(line.slice(0, start)) + line.slice(start, end) + blankReferences(line.slice(end));
    if (last)
      return;
    if (line.length === 0 && index === 0)
      out += BLANK_REFERENCES[" "];
    out += line.length === 0 ? BACKSLASH_BREAK : TWO_SPACE_BREAK;
  });
  return out;
};
var inlineBreaksToHtml = (text) => text.split(/\r?\n/u).map((line, index, lines) => {
  if (index === lines.length - 1)
    return line;
  if (line === "\\")
    return "";
  let end = line.length;
  while (end > 0 && itemBefore(line, end) === " ")
    end--;
  return line.slice(0, end);
}).join("<br>");
var LINK_URL_ENCODED = { "(": "%28", ")": "%29" };
function escapeLinkUrl(url) {
  return url.replace(/[()<>"\s]/gu, (ch) => LINK_URL_ENCODED[ch] ?? encodeURIComponent(ch));
}
function escapeAltText(text) {
  return text.replace(/(?<ch>[\\[\]])/gu, "\\$<ch>").replace(/\r?\n/gu, " ");
}
function escapeLeadingBlockMarker(text) {
  return text.replace(/^(?<ws>[ \t]*)(?<marker>[#>=])/gmu, "$<ws>\\$<marker>").replace(/^(?<ws>[ \t]*)(?<marker>[-+*])(?=[ \t]|$)/gmu, "$<ws>\\$<marker>").replace(/^(?<ws>[ \t]*)-(?=[- \t]*$)/gmu, "$<ws>\\-").replace(/^(?<ws>[ \t]*)(?<num>\d{1,9})(?<marker>[.)])(?<after>[ \t])/gmu, "$<ws>$<num>\\$<marker>$<after>");
}
var escapePlainTextBlock = (text) => escapeLeadingBlockMarker(escapeInline(text));
export {
  escapeAltText,
  escapeInline,
  escapeLeadingBlockMarker,
  escapeLinkUrl,
  escapePlainTextBlock,
  escapeTableCell,
  inlineBreaksToHtml,
  protectBreakBlanks
};
