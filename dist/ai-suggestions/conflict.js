// src/ai-suggestions/conflict.ts
import { buildPositionalText } from "./text-positions.js";
var ANCHOR_SEARCH_WINDOW_PM = 2000;
function resolveSuggestionAnchor(doc, suggestion) {
  const docSize = doc.content.size;
  const { from, to } = suggestion.range;
  if (from >= 0 && to <= docSize && to - from === suggestion.originalText.length) {
    const slice = doc.textBetween(from, to, `
`, `
`);
    if (slice === suggestion.originalText) {
      return { from, to };
    }
  }
  const windowStart = Math.max(0, from - ANCHOR_SEARCH_WINDOW_PM);
  const windowEnd = Math.min(docSize, to + ANCHOR_SEARCH_WINDOW_PM);
  const positional = buildPositionalText(doc, windowStart, windowEnd);
  const needles = [
    {
      needle: suggestion.contextBefore + suggestion.originalText + suggestion.contextAfter,
      prefix: suggestion.contextBefore.length
    },
    {
      needle: suggestion.originalText + suggestion.contextAfter,
      prefix: 0
    },
    {
      needle: suggestion.contextBefore + suggestion.originalText,
      prefix: suggestion.contextBefore.length
    },
    { needle: suggestion.originalText, prefix: 0 }
  ];
  for (const { needle, prefix } of needles) {
    if (needle.length === 0) {
      continue;
    }
    const firstHit = positional.text.indexOf(needle);
    if (firstHit === -1) {
      continue;
    }
    const secondHit = positional.text.indexOf(needle, firstHit + 1);
    if (secondHit !== -1) {
      continue;
    }
    const originalTextStart = firstHit + prefix;
    const originalTextEnd = originalTextStart + suggestion.originalText.length;
    if (suggestion.originalText.length === 0) {
      const point = positional.pmPositionAt(originalTextStart);
      return { from: point, to: point };
    }
    return positional.pmRangeAt(originalTextStart, originalTextEnd);
  }
  return null;
}
function isSuggestionStale(doc, suggestion) {
  return resolveSuggestionAnchor(doc, suggestion) === null;
}
export {
  isSuggestionStale,
  resolveSuggestionAnchor
};
