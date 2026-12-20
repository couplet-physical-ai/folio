// src/types/canonicalCapabilities.ts
var CANONICAL_GAP = {
  trackedTableStructure: "tracked-table-structure"
};
var CANONICAL_RULE = {
  contentControlLock: "contentControlLock",
  linkSuggestionShape: "linkSuggestionShape",
  revisionContentShape: "revisionContentShape",
  tableSnapshotPresence: "tableSnapshotPresence"
};
var CANONICAL_RULE_MESSAGE_KEYS = {
  contentControlLock: "editor.contentLocked",
  linkSuggestionShape: "editor.linkSuggestionUnavailable",
  revisionContentShape: "editor.suggestionUnavailable",
  tableSnapshotPresence: "editor.changeNotApplied"
};
var CANONICAL_CONDITION = {
  notReady: "notReady",
  notEditable: "notEditable",
  composing: "composing",
  invalidRequest: "invalidRequest",
  idSpace: "idSpace",
  stale: "stale",
  hostTransaction: "hostTransaction",
  internal: "internal"
};
var CANONICAL_GAP_MESSAGE_KEY = "editor.changeUnavailable";
var CANONICAL_CONDITION_MESSAGE_KEY = "editor.changeNotApplied";
var canonicalRefusalNotice = (ground, translate) => {
  if (ground.rule !== undefined)
    return translate(CANONICAL_RULE_MESSAGE_KEYS[ground.rule]);
  if (ground.condition !== undefined)
    return translate(CANONICAL_CONDITION_MESSAGE_KEY);
  return translate(CANONICAL_GAP_MESSAGE_KEY);
};
var CANONICAL_CAPABILITIES = {
  [CANONICAL_GAP.trackedTableStructure]: {
    owner: "controller",
    kind: "refusal",
    adapters: ["react", "vue"],
    summary: "Suggested table changes refuse markup the tracked table records cannot express: a row insertion or deletion in a table holding captured markup, wrapper stacks or row content controls; a column or cell edit in a table whose rows keep captured markup between their cells; a table inserted or deleted with captured markup, bookmarks, wrapper stacks or property revisions; a column deletion through a cell spanning other columns."
  }
};
var canonicalRefusalMessage = (gap, message) => `[${gap}] ${message}`;
export {
  CANONICAL_CAPABILITIES,
  CANONICAL_CONDITION,
  CANONICAL_CONDITION_MESSAGE_KEY,
  CANONICAL_GAP,
  CANONICAL_GAP_MESSAGE_KEY,
  CANONICAL_RULE,
  CANONICAL_RULE_MESSAGE_KEYS,
  canonicalRefusalMessage,
  canonicalRefusalNotice
};
