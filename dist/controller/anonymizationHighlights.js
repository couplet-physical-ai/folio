// src/controller/anonymizationHighlights.ts
import {
  OP_STORIES
} from "@stll/docx-core/ops";
import {
  collectTextblockChunks,
  joinChunks,
  offsetToDocPos
} from "../prosemirror/plugins/pmTextScan.js";
var NO_ANONYMIZATION_TERMS = Object.freeze([]);
var slugAnonymizationLabel = (label) => label.toLowerCase().replace(/[^a-z0-9]+/gu, "-");
var compileTerms = (terms) => {
  const escape = (value) => value.replaceAll(/[\\^$.*+?()[\]{}|]/gu, "\\$&").replaceAll(/\s+/gu, "\\s+");
  const compiled = [];
  const seen = new Set;
  for (const term of terms) {
    const surfaces = [term.canonical, ...term.variants ?? []].filter((surface) => surface.length > 0);
    if (surfaces.length === 0)
      continue;
    surfaces.sort((a, b) => b.length - a.length);
    const key = surfaces.join("|").toLowerCase();
    if (seen.has(key))
      continue;
    seen.add(key);
    compiled.push({
      term,
      regex: new RegExp(`(?<![\\p{L}\\p{N}])(?:${surfaces.map(escape).join("|")})(?![\\p{L}\\p{N}])`, "giu")
    });
  }
  return compiled;
};
var scanBlock = (node, position, compiled, addressAt) => {
  const found = [];
  for (const chunks of collectTextblockChunks(node, 0)) {
    const joined = joinChunks(chunks);
    for (const { regex, term } of compiled) {
      regex.lastIndex = 0;
      for (let match = regex.exec(joined);match !== null; match = regex.exec(joined)) {
        found.push({
          from: offsetToDocPos(chunks, match.index),
          to: offsetToDocPos(chunks, match.index + match[0].length, "end"),
          term
        });
        if (regex.lastIndex === match.index)
          regex.lastIndex += 1;
      }
    }
  }
  if (found.length === 0)
    return EMPTY_BLOCK;
  found.sort((a, b) => a.from !== b.from ? a.from - b.from : b.to - a.to);
  const kept = [];
  let cursor = -1;
  for (const match of found) {
    if (match.from < cursor)
      continue;
    cursor = match.to;
    const start = addressAt(position + match.from);
    const end = addressAt(position + match.to);
    kept.push({
      ...match,
      address: start === null || end === null ? null : {
        start,
        end,
        label: match.term.label,
        canonical: match.term.canonical
      }
    });
  }
  return kept;
};
var EMPTY_BLOCK = Object.freeze([]);
var NO_ANONYMIZATION_HIGHLIGHTS = Object.freeze({
  shown: Object.freeze([]),
  matches: Object.freeze([])
});
var storyKey = (story) => {
  if (story === OP_STORIES.MAIN)
    return story;
  if ("rId" in story)
    return `${story.kind}:${story.rId}`;
  return `${story.kind}:${String(story.id)}`;
};
var readStory = ({
  source,
  scanned,
  compiled,
  blocks,
  shown
}) => {
  source.doc.descendants((node, position) => {
    if (!node.isTextblock)
      return true;
    let found = scanned.get(node);
    if (found === undefined) {
      found = scanBlock(node, position, compiled, source.addressAt);
      scanned.set(node, found);
    }
    if (found.length > 0) {
      blocks.push(found);
      for (const match of found)
        shown.push({
          story: source.story,
          from: position + match.from,
          to: position + match.to,
          label: match.term.label,
          canonical: match.term.canonical
        });
    }
    return false;
  });
};
var createAnonymizationHighlights = () => {
  let terms = [];
  let compiled = [];
  let scans = new Map;
  let last = { blocks: [], matches: NO_ANONYMIZATION_HIGHLIGHTS.matches };
  return {
    read: (nextTerms, sources) => {
      if (nextTerms !== terms) {
        terms = nextTerms;
        compiled = compileTerms(nextTerms);
        scans = new Map;
      }
      if (compiled.length === 0) {
        last = { blocks: [], matches: NO_ANONYMIZATION_HIGHLIGHTS.matches };
        return NO_ANONYMIZATION_HIGHLIGHTS;
      }
      const blocks = [];
      const shown = [];
      for (const source of sources()) {
        const key = storyKey(source.story);
        let scanned = scans.get(key);
        if (scanned === undefined) {
          scanned = new WeakMap;
          scans.set(key, scanned);
        }
        readStory({ source, scanned, compiled, blocks, shown });
      }
      const unchanged = blocks.length === last.blocks.length && blocks.every((block, index) => block === last.blocks[index]);
      const matches = unchanged ? last.matches : blocks.flatMap((block) => block.flatMap((match) => match.address === null ? [] : [match.address]));
      last = { blocks, matches };
      return { shown, matches };
    }
  };
};
export {
  NO_ANONYMIZATION_HIGHLIGHTS,
  NO_ANONYMIZATION_TERMS,
  createAnonymizationHighlights,
  slugAnonymizationLabel
};
