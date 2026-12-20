// src/ai-edits/inline-emphasis.ts
var MARKERS = [
  { marker: "***", bold: true, italic: true },
  { marker: "**", bold: true, italic: false }
];
var isSpace = (ch) => ch === undefined || ch === " " || ch === "\t" || ch === `
`;
var matchMarkerAt = (input, at) => MARKERS.find((m) => input.startsWith(m.marker, at));
var appendLiteral = (runs, text) => {
  if (text.length === 0) {
    return;
  }
  const last = runs.at(-1);
  if (last && !last.bold && !last.italic) {
    last.text += text;
    return;
  }
  runs.push({ text, bold: false, italic: false });
};
var parseInlineEmphasisRuns = (input) => {
  const runs = [];
  let buffer = "";
  let i = 0;
  const flushBuffer = () => {
    appendLiteral(runs, buffer);
    buffer = "";
  };
  while (i < input.length) {
    const ch = input[i];
    const matched = matchMarkerAt(input, i);
    if (!matched) {
      buffer += ch;
      i += 1;
      continue;
    }
    const contentStart = i + matched.marker.length;
    const closeIdx = input.indexOf(matched.marker, contentStart);
    const content = closeIdx === -1 ? "" : input.slice(contentStart, closeIdx);
    const isSpan = closeIdx !== -1 && content.length > 0 && !isSpace(content[0]) && !isSpace(content.at(-1));
    if (!isSpan) {
      buffer += ch;
      i += 1;
      continue;
    }
    flushBuffer();
    runs.push({ text: content, bold: matched.bold, italic: matched.italic });
    i = closeIdx + matched.marker.length;
  }
  flushBuffer();
  return runs;
};
var hasEmphasis = (runs) => runs.some((run) => run.bold || run.italic);
var hasInlineEmphasis = (input) => hasEmphasis(parseInlineEmphasisRuns(input));
var stripInlineEmphasisMarkers = (input) => {
  const runs = parseInlineEmphasisRuns(input);
  if (!hasEmphasis(runs)) {
    return input;
  }
  return runs.map((run) => run.text).join("");
};
export {
  hasInlineEmphasis,
  parseInlineEmphasisRuns,
  stripInlineEmphasisMarkers
};
