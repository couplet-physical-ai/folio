// src/display-list/build/buildContext.ts
import { AUTHOR_COLORS } from "../../utils/authorColors.js";
import { parseDisplayColor, SUGGESTION_COLOR } from "./colors.js";

class AuthorColorTable {
  indexByAuthor = new Map;
  colorFor(author) {
    const key = author ?? "";
    let index = this.indexByAuthor.get(key);
    if (index === undefined) {
      index = this.indexByAuthor.size % AUTHOR_COLORS.length;
      this.indexByAuthor.set(key, index);
    }
    return parseDisplayColor(AUTHOR_COLORS[index]) ?? SUGGESTION_COLOR;
  }
}
var trackedChangeColor = (authorColors, changeAuthor, isSuggestion) => isSuggestion ? SUGGESTION_COLOR : authorColors.colorFor(changeAuthor);
export {
  AuthorColorTable,
  trackedChangeColor
};
