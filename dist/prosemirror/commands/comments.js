// src/prosemirror/commands/comments.ts
import {
  addCommentMark,
  findChangeAtPosition,
  findNextChange,
  findParagraphBoundaryChangeAtPosition,
  findPreviousChange,
  removeCommentMark,
  trackedChangeEntryRevisionIds
} from "../projectionReview.js";
import { isPPrMarkAttr, paragraphMarkWasAdded } from "../revisionCarriers.js";
import {
  findAIEditRevisionRange,
  isTableCellRevisionAttr,
  isTableRowRevisionAttr
} from "../revisionRangeQueries.js";
import {
  collectSuggestions,
  findSuggestionRange,
  getSuggestions,
  isSuggestionMark,
  mergeSegments,
  pendingSuggestionRevisionIds,
  readStructuralSuggestion,
  readSuggestedMarker,
  readSuggestedParagraphMark,
  readSuggestedParagraphPropertyChange,
  suggestedCommentOf,
  suggestionCommentIds,
  suggestionIdOfMarkRecord,
  suggestionIdOfRevision,
  suggestionOwnersByRevision
} from "../suggestionQueries.js";
export {
  addCommentMark,
  collectSuggestions,
  findAIEditRevisionRange,
  findChangeAtPosition,
  findNextChange,
  findParagraphBoundaryChangeAtPosition,
  findPreviousChange,
  findSuggestionRange,
  getSuggestions,
  isPPrMarkAttr,
  isSuggestionMark,
  isTableCellRevisionAttr,
  isTableRowRevisionAttr,
  mergeSegments,
  paragraphMarkWasAdded,
  pendingSuggestionRevisionIds,
  readStructuralSuggestion,
  readSuggestedMarker,
  readSuggestedParagraphMark,
  readSuggestedParagraphPropertyChange,
  removeCommentMark,
  suggestedCommentOf,
  suggestionCommentIds,
  suggestionIdOfMarkRecord,
  suggestionIdOfRevision,
  suggestionOwnersByRevision,
  trackedChangeEntryRevisionIds
};
