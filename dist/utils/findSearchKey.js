// src/utils/findSearchKey.ts
import { documentStories, storyBody } from "@stll/docx-core/ops";
var createFindQueryKey = (query, options) => {
  const matchingOptions = {
    matchCase: options.matchCase,
    matchWholeWord: options.matchWholeWord,
    useRegex: options.useRegex ?? false,
    displayMode: options.displayMode ?? "all-markup",
    includeComments: options.includeComments ?? false
  };
  return JSON.stringify([query, matchingOptions]);
};
var createFindSearchKey = ({
  query,
  options,
  document,
  bodyVersion,
  context
}) => ({
  query: createFindQueryKey(query, options),
  bodyVersion: bodyVersion ?? JSON.stringify(document.package.document.content),
  documentVersion: JSON.stringify([
    documentStories(document).filter((story) => story !== "main").map((story) => [story, storyBody(document, story)]),
    document.package.document.comments ?? [],
    document.package.document.sections?.map(({ properties }) => properties) ?? []
  ]),
  storyScope: JSON.stringify(context?.renderedStories?.map((story) => JSON.stringify(story)).toSorted() ?? null)
});
var sameFindSearchKey = (previous, current) => previous !== null && previous.query === current.query && sameFindDocumentVersion(previous, current) && previous.storyScope === current.storyScope;
var sameFindDocumentVersion = (previous, current) => sameFindBodyVersion(previous, current) && previous.documentVersion === current.documentVersion;
var sameFindBodyVersion = (previous, current) => previous.bodyVersion === current.bodyVersion;
export {
  createFindQueryKey,
  createFindSearchKey,
  sameFindBodyVersion,
  sameFindSearchKey
};
