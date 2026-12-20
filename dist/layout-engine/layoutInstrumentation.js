// src/layout-engine/layoutInstrumentation.ts
function recordMeasureOutcome(blockIndex, block, outcome) {
  const instrumentation = globalThis.__folioLayoutInstrumentation;
  if (!instrumentation)
    return;
  const event = { blockIndex, blockKind: block.kind };
  switch (outcome) {
    case "measured":
      instrumentation.onMeasureBlock?.(event);
      return;
    case "reused":
      instrumentation.onReuseMeasure?.(event);
      return;
    case "constant":
      return;
    default: {
      const unhandled = outcome;
      throw new TypeError(`Unhandled measure outcome ${String(unhandled)}`);
    }
  }
}
function recordMeasureBlockError(blockIndex, block, error) {
  globalThis.__folioLayoutInstrumentation?.onMeasureBlockError?.({
    blockIndex,
    blockKind: block.kind,
    message: error instanceof Error ? error.message : String(error)
  });
}
function recordDocumentBuilt(kind) {
  globalThis.__folioLayoutInstrumentation?.onDocumentBuilt?.({ kind });
}
function recordLayoutComplete(reason = "manual") {
  globalThis.__folioLayoutInstrumentation?.onLayoutComplete?.({ reason });
}
function recordSelectiveSaveAttempt(event) {
  globalThis.__folioLayoutInstrumentation?.onSelectiveSaveAttempt?.(event);
}
function recordLayoutStart(reason) {
  globalThis.__folioLayoutInstrumentation?.onLayoutStart?.({ reason });
}
function recordLayoutError(reason, error) {
  const message = error instanceof Error ? error.message : String(error);
  globalThis.__folioLayoutInstrumentation?.onLayoutError?.({
    message,
    reason
  });
}
function recordMarkupViewIncomplete(view) {
  globalThis.__folioLayoutInstrumentation?.onMarkupViewIncomplete?.({ view });
}
function recordUnplacedField(field) {
  globalThis.__folioLayoutInstrumentation?.onUnplacedField?.(field);
}
function recordHyphenationDictionaryError(dictionary, error) {
  globalThis.__folioLayoutInstrumentation?.onHyphenationDictionaryError?.({
    dictionary,
    message: error.message
  });
}
function recordLayoutPhase(reason, phase, durationMs) {
  globalThis.__folioLayoutInstrumentation?.onLayoutPhase?.({
    durationMs,
    phase,
    reason
  });
}
function recordHiddenEditorStateCreate(reason) {
  globalThis.__folioLayoutInstrumentation?.onHiddenEditorStateCreate?.({
    reason
  });
}
function recordHiddenEditorPhase(reason, phase, durationMs) {
  globalThis.__folioLayoutInstrumentation?.onHiddenEditorPhase?.({
    durationMs,
    phase,
    reason
  });
}
function recordDocumentLoadPhase(phase, durationMs) {
  globalThis.__folioLayoutInstrumentation?.onDocumentLoadPhase?.({
    durationMs,
    phase
  });
}
export {
  recordDocumentBuilt,
  recordDocumentLoadPhase,
  recordHiddenEditorPhase,
  recordHiddenEditorStateCreate,
  recordHyphenationDictionaryError,
  recordLayoutComplete,
  recordLayoutError,
  recordLayoutPhase,
  recordLayoutStart,
  recordMarkupViewIncomplete,
  recordMeasureBlockError,
  recordMeasureOutcome,
  recordSelectiveSaveAttempt,
  recordUnplacedField
};
