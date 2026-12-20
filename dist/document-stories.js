// src/document-stories.ts
var documentStoryKey = (story) => {
  if (story.type === "main") {
    return story.type;
  }
  if (story.type === "header" || story.type === "footer") {
    return `${story.type}:${story.relationshipId}`;
  }
  return `${story.type}:${String(story.noteId)}`;
};
var pairFolioDocumentStories = (baseStories, revisedStories) => {
  const revisedByKey = new Map(revisedStories.map((story) => [documentStoryKey(story), story]));
  const pairedKeys = new Set;
  const pairedByIdentity = new Map;
  for (const baseStory of baseStories) {
    const key = documentStoryKey(baseStory);
    const revisedStory = revisedByKey.get(key);
    if (revisedStory) {
      pairedKeys.add(key);
      pairedByIdentity.set(baseStory, revisedStory);
    }
  }
  const unpairedRevisedOfKind = (kind) => revisedStories.filter((story) => story.type === kind && !pairedKeys.has(documentStoryKey(story)));
  const remaining = {
    header: unpairedRevisedOfKind("header"),
    footer: unpairedRevisedOfKind("footer")
  };
  const pairs = [];
  for (const baseStory of baseStories) {
    const identityMatch = pairedByIdentity.get(baseStory);
    if (identityMatch) {
      pairs.push({ baseStory, revisedStory: identityMatch });
      continue;
    }
    if (baseStory.type !== "header" && baseStory.type !== "footer") {
      pairs.push({ baseStory, revisedStory: null });
      continue;
    }
    const byOrder = remaining[baseStory.type].shift() ?? null;
    if (byOrder) {
      pairedKeys.add(documentStoryKey(byOrder));
    }
    pairs.push({ baseStory, revisedStory: byOrder });
  }
  for (const revisedStory of revisedStories) {
    if (!pairedKeys.has(documentStoryKey(revisedStory))) {
      pairs.push({ baseStory: null, revisedStory });
    }
  }
  return pairs;
};
export {
  pairFolioDocumentStories
};
