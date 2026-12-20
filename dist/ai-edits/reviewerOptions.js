// src/ai-edits/reviewerOptions.ts
import { MAX_REVISION_ID } from "@stll/docx-core/model";
import {
  BOOLEAN_OPTION_RULE,
  findUnexpectedKey,
  isPlainObject,
  memberRule,
  objectRule,
  optionalOption,
  requiredOption,
  STRING_OPTION_RULE,
  valueRule
} from "../strict-options.js";
var UNDEFINED_REFERENCE_POLICIES = {
  refuse: true,
  keep: true
};
var APPLY_MODES = {
  direct: true,
  "tracked-changes": true,
  suggested: true
};
var WORD_DIFF_GRANULARITY_DOMAIN = {
  word: true,
  character: true
};
var REPLACEMENT_BACKGROUNDS = {
  clear: true,
  keep: true
};
var REJECT_MODES = {
  direct: true,
  tracked: true
};
var RESOLVED_VIEWS = {
  original: true,
  final: true
};
var SAVE_REPACK_POLICIES = {
  allow: true,
  refuse: true
};
var SAVE_REVIEW_HISTORY_POLICIES = {
  keep: true,
  omit: true
};
var REVIEWER_SESSIONS = {
  canonical: true
};
var isNonNegativeSafeInteger = (value) => Number.isSafeInteger(value) && Number(value) >= 0;
var arrayRule = (description, accepts) => valueRule(description, (value) => {
  if (!Array.isArray(value))
    return false;
  const entries = value;
  for (const entry of entries)
    if (!accepts(entry))
      return false;
  return true;
});
var SNAPSHOT_RULE = valueRule("a snapshot from snapshot() or snapshotStory()", (value) => isPlainObject(value) && Array.isArray(value["blocks"]) && isPlainObject(value["anchors"]));
var isStoryHandle = (value) => {
  if (!isPlainObject(value))
    return false;
  switch (value["type"]) {
    case "main":
      return findUnexpectedKey(value, ["type"]) === undefined;
    case "header":
    case "footer":
      return findUnexpectedKey(value, ["type", "relationshipId"]) === undefined && typeof value["relationshipId"] === "string";
    case "footnote":
    case "endnote":
      return findUnexpectedKey(value, ["type", "noteId"]) === undefined && Number.isSafeInteger(value["noteId"]);
    default:
      return false;
  }
};
var STORY_RULE = valueRule('{ type: "main" }, { type: "header" | "footer", relationshipId }, or { type: "footnote" | "endnote", noteId }', isStoryHandle);
var REVISION_STAMP_FIELDS = {
  date: requiredOption(STRING_OPTION_RULE),
  idSeed: requiredOption(valueRule("a non-negative integer", isNonNegativeSafeInteger))
};
var REVISION_STAMP_RULE = objectRule(REVISION_STAMP_FIELDS);
var APPLY_MODE_RULE = memberRule(APPLY_MODES);
var WORD_DIFF_FIELDS = {
  granularity: optionalOption(memberRule(WORD_DIFF_GRANULARITY_DOMAIN))
};
var APPLY_DOCUMENT_OPERATIONS_FIELDS = {
  undefinedReferences: requiredOption(memberRule(UNDEFINED_REFERENCE_POLICIES)),
  snapshot: optionalOption(SNAPSHOT_RULE),
  revisionStamp: optionalOption(REVISION_STAMP_RULE),
  wordDiff: optionalOption(objectRule(WORD_DIFF_FIELDS))
};
var BATCH_FIELDS = {
  version: true,
  operations: true,
  mode: true,
  atomic: true,
  dryRun: true,
  precondition: true,
  existingRevisions: true
};
var batchFieldHints = (hint) => Object.fromEntries(Object.keys(BATCH_FIELDS).map((key) => [
  key,
  `${key} belongs in the batch: ${hint(key)}`
]));
var APPLY_OPERATIONS_OPTIONS = {
  entry: "FolioDocxReviewer.applyOperations",
  fields: {
    ...APPLY_DOCUMENT_OPERATIONS_FIELDS,
    mode: optionalOption(APPLY_MODE_RULE)
  },
  misplaced: batchFieldHints((key) => `call applyDocumentOperations({ version, operations, ${key} }, options)`)
};
var APPLY_DOCUMENT_OPERATIONS_OPTIONS = {
  entry: "FolioDocxReviewer.applyDocumentOperations",
  fields: APPLY_DOCUMENT_OPERATIONS_FIELDS,
  misplaced: batchFieldHints((key) => `pass { ...batch, ${key} } as the first argument`)
};
var APPLY_DOCUMENT_OPERATIONS_TO_STORY_OPTIONS = {
  entry: "FolioDocxReviewer.applyDocumentOperationsToStory",
  fields: {
    ...APPLY_DOCUMENT_OPERATIONS_FIELDS,
    story: requiredOption(STORY_RULE),
    batch: requiredOption(valueRule("a document operation batch", isPlainObject)),
    tableTemplates: optionalOption(valueRule("a Map of table nodes by operation id", (value) => value instanceof Map)),
    replacementBackground: optionalOption(memberRule(REPLACEMENT_BACKGROUNDS))
  },
  misplaced: batchFieldHints((key) => `pass batch: { ...batch, ${key} }`)
};
var REVIEWER_OPTIONS = {
  entry: "FolioDocxReviewer.fromBuffer",
  fields: {
    author: optionalOption(STRING_OPTION_RULE),
    password: optionalOption(STRING_OPTION_RULE),
    reservedRevisionIds: optionalOption(arrayRule("an array of revision ids", (id) => isNonNegativeSafeInteger(id) && Number(id) <= MAX_REVISION_ID)),
    session: optionalOption(memberRule(REVIEWER_SESSIONS))
  }
};
var APPLY_AI_EDITS_TO_BUFFER_OPTIONS = {
  entry: "applyFolioAIEditsToBuffer",
  fields: {
    author: optionalOption(STRING_OPTION_RULE),
    mode: optionalOption(APPLY_MODE_RULE),
    snapshot: optionalOption(SNAPSHOT_RULE),
    session: optionalOption(memberRule(REVIEWER_SESSIONS))
  }
};
var rejectOptions = (entry) => ({
  entry,
  fields: {
    mode: optionalOption(memberRule(REJECT_MODES)),
    date: optionalOption(STRING_OPTION_RULE)
  },
  refine: (value) => value["date"] !== undefined && value["mode"] !== "tracked" ? {
    path: "$.date",
    reason: 'date applies only to a tracked rejection; pass mode: "tracked" or leave date out'
  } : null
});
var REJECT_CHANGE_OPTIONS = rejectOptions("FolioDocxReviewer.rejectChange");
var REJECT_CHANGES_OPTIONS = rejectOptions("FolioDocxReviewer.rejectChanges");
var REJECT_ALL_OPTIONS = rejectOptions("FolioDocxReviewer.rejectAll");
var ACCEPT_SUGGESTION_OPTIONS = {
  entry: "FolioDocxReviewer.acceptSuggestion",
  fields: {
    author: optionalOption(STRING_OPTION_RULE)
  }
};
var RESOLVE_COMMENT_OPTIONS = {
  entry: "FolioDocxReviewer.resolveComment",
  fields: {
    resolved: optionalOption(BOOLEAN_OPTION_RULE)
  }
};
var REPLY_OPTIONS = {
  entry: "FolioDocxReviewer.replyTo",
  fields: {
    text: requiredOption(STRING_OPTION_RULE),
    author: optionalOption(STRING_OPTION_RULE),
    initials: optionalOption(STRING_OPTION_RULE),
    date: optionalOption(STRING_OPTION_RULE)
  }
};
var REAUTHOR_OPTIONS = {
  entry: "FolioDocxReviewer.reauthorChanges",
  fields: {
    author: requiredOption(STRING_OPTION_RULE),
    date: optionalOption(STRING_OPTION_RULE)
  }
};
var DELETE_COMMENTS_OPTIONS = {
  entry: "FolioDocxReviewer.deleteComments",
  fields: {
    ids: optionalOption(arrayRule("an array of comment ids", Number.isSafeInteger)),
    author: optionalOption(STRING_OPTION_RULE)
  },
  refine: (value) => value["ids"] === undefined === (value["author"] === undefined) ? { path: "$", reason: "expected exactly one of ids or author" } : null
};
var RESOLVE_REVIEWED_STORY_OPTIONS = {
  entry: "FolioDocxReviewer.resolveReviewedStory",
  fields: {
    story: optionalOption(STORY_RULE),
    view: requiredOption(memberRule(RESOLVED_VIEWS))
  }
};
var TABLE_CELL_COORDINATE_KEYS = {
  tableIndex: true,
  rowIndex: true,
  cellIndex: true
};
var TABLE_GEOMETRY_PAIRING_KEYS = {
  base: true,
  target: true
};
var holdsExactly = (value, keys, accepts) => {
  const names = Object.keys(keys);
  return isPlainObject(value) && findUnexpectedKey(value, names) === undefined && names.every((name) => accepts(value[name]));
};
var isTableCellCoordinate = (value) => holdsExactly(value, TABLE_CELL_COORDINATE_KEYS, isNonNegativeSafeInteger);
var isTableGeometryPairing = (value) => holdsExactly(value, TABLE_GEOMETRY_PAIRING_KEYS, isTableCellCoordinate);
var MATCH_STORY_TABLE_GEOMETRY_OPTIONS = {
  entry: "FolioDocxReviewer.matchStoryTableGeometry",
  fields: {
    story: optionalOption(STORY_RULE),
    targetTables: requiredOption(valueRule("a Map of table nodes by table index", (value) => value instanceof Map)),
    pairings: requiredOption(arrayRule("an array of cell pairings", isTableGeometryPairing)),
    revisionStamp: requiredOption(REVISION_STAMP_RULE)
  }
};
var SAVE_OPTIONS = {
  entry: "FolioDocxReviewer.save",
  fields: {
    repack: optionalOption(memberRule(SAVE_REPACK_POLICIES)),
    reviewHistory: optionalOption(memberRule(SAVE_REVIEW_HISTORY_POLICIES))
  }
};
export {
  ACCEPT_SUGGESTION_OPTIONS,
  APPLY_AI_EDITS_TO_BUFFER_OPTIONS,
  APPLY_DOCUMENT_OPERATIONS_OPTIONS,
  APPLY_DOCUMENT_OPERATIONS_TO_STORY_OPTIONS,
  APPLY_MODE_RULE,
  APPLY_OPERATIONS_OPTIONS,
  DELETE_COMMENTS_OPTIONS,
  MATCH_STORY_TABLE_GEOMETRY_OPTIONS,
  REAUTHOR_OPTIONS,
  REJECT_ALL_OPTIONS,
  REJECT_CHANGES_OPTIONS,
  REJECT_CHANGE_OPTIONS,
  REPLY_OPTIONS,
  RESOLVE_COMMENT_OPTIONS,
  RESOLVE_REVIEWED_STORY_OPTIONS,
  REVIEWER_OPTIONS,
  REVISION_STAMP_RULE,
  SAVE_OPTIONS
};
