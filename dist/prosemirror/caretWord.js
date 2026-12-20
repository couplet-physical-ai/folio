// src/prosemirror/caretWord.ts
import { TextSelection } from "prosemirror-state";
import {
  DICTIONARY_BREAK_SCRIPT,
  dictionaryWordBreaks
} from "../layout-engine/measure/lineBreakProvider.js";
var WORD_CHARACTER = /^[\p{L}\p{M}\p{N}'’­‌‍]$/u;
var wordCharacters = (block, contentStart) => {
  const characters = [];
  block.descendants((node, offset) => {
    if (!node.isText)
      return true;
    if (node.marks.some((mark) => mark.type.name === "deletion"))
      return false;
    let position = contentStart + offset;
    for (const character of node.text ?? "") {
      if (WORD_CHARACTER.test(character)) {
        characters.push({ from: position, to: position + character.length });
      }
      position += character.length;
    }
    return false;
  });
  return characters;
};
var dictionaryWord = (text, offset) => {
  const breaks = dictionaryWordBreaks(text);
  if (breaks.includes(offset))
    return null;
  return {
    start: breaks.findLast((index) => index < offset) ?? 0,
    end: breaks.find((index) => index > offset) ?? text.length
  };
};
var caretWordAt = (state) => {
  const { selection } = state;
  if (!(selection instanceof TextSelection) || !selection.empty)
    return null;
  return caretWordAround(state.doc, selection.from);
};
var caretWordAround = (doc, position) => {
  const $caret = doc.resolve(position);
  if (!$caret.parent.isTextblock)
    return null;
  const characters = wordCharacters($caret.parent, $caret.start());
  const after = characters.findIndex(({ from }) => from === $caret.pos);
  if (after <= 0 || characters[after - 1]?.to !== $caret.pos)
    return null;
  let first = after - 1;
  while (first > 0 && characters[first - 1]?.to === characters[first]?.from) {
    first -= 1;
  }
  let last = after;
  while (last < characters.length - 1 && characters[last + 1]?.from === characters[last]?.to) {
    last += 1;
  }
  const from = characters[first]?.from;
  const to = characters[last]?.to;
  if (from === undefined || to === undefined)
    return null;
  const text = doc.textBetween(from, to);
  if (!DICTIONARY_BREAK_SCRIPT.test(text))
    return { from, to };
  const word = dictionaryWord(text, $caret.pos - from);
  return word === null ? null : { from: from + word.start, to: from + word.end };
};
export {
  caretWordAround,
  caretWordAt
};
