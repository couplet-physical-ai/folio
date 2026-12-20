// src/docx/inlineContentRemovals.ts
import { consolidateParagraphContent } from "./runConsolidator.js";

class InlineContentRemovals {
  #byContent = new Map;
  mark({ content, index }) {
    const indexes = this.#byContent.get(content);
    if (indexes) {
      indexes.add(index);
      return;
    }
    this.#byContent.set(content, new Set([index]));
  }
  apply() {
    let removed = 0;
    for (const [content, indexes] of this.#byContent) {
      if (indexes.size === 0) {
        continue;
      }
      const kept = content.filter((_, index) => !indexes.has(index));
      removed += content.length - kept.length;
      const next = consolidateParagraphContent(kept);
      content.length = 0;
      content.push(...next);
    }
    return removed;
  }
}
export {
  InlineContentRemovals
};
