// src/docx/mergePropertyChangeLinks.ts
import { storyParagraphs } from "@stll/docx-core/ops";
var linkMergePropertyChanges = (blocks) => {
  const paragraphs = storyParagraphs({ content: blocks });
  const deletions = new Set;
  for (const { paragraph } of paragraphs) {
    const mark = paragraph.pPrMark;
    const deletion = mark?.kind === "del" ? mark.info.id : mark?.deletion?.info.id;
    if (deletion !== undefined)
      deletions.add(deletion);
  }
  if (deletions.size === 0)
    return;
  for (const { paragraph } of paragraphs) {
    const [change, ...rest] = paragraph.propertyChanges ?? [];
    if (change === undefined || change.resolvesWith !== undefined || !deletions.has(change.info.id))
      continue;
    paragraph.propertyChanges = [
      { ...change, resolvesWith: change.info.id },
      ...rest
    ];
  }
};
export {
  linkMergePropertyChanges
};
