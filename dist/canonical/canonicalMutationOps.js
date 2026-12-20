// src/canonical/canonicalMutationOps.ts
import * as docxOps from "@stll/docx-core/ops";
import { lockViolationBetween } from "./canonicalLockGuard.js";
import { rebaseHistorySteps, remoteSelection } from "./canonicalRemoteHistory.js";
import { canonicalRevisionLocks } from "./canonicalRevisionLocks.js";
var DEFAULT_CANONICAL_MUTATION_OPS = {
  applyDocumentOp: (...args) => docxOps.applyDocumentOp(...args),
  applyDocumentOps: (...args) => docxOps.applyDocumentOps(...args),
  combineEdits: (...args) => docxOps.combineEdits(...args),
  compileEditorIntent: (...args) => docxOps.compileEditorIntent(...args),
  createEditorIntentIdAllocator: (...args) => docxOps.createEditorIntentIdAllocator(...args),
  inverseMeetingDocument: (...args) => docxOps.inverseMeetingDocument(...args),
  lockViolationBetween,
  canonicalRevisionLocks,
  rebaseHistorySteps,
  remoteSelection
};
export {
  DEFAULT_CANONICAL_MUTATION_OPS
};
