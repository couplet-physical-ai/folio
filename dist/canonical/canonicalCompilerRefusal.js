// src/canonical/canonicalCompilerRefusal.ts
import {
  DOCUMENT_OP_REFUSAL_REASONS
} from "@stll/docx-core/ops";
import { groundForDocumentOpRefusal } from "./canonicalRefusalGrounds.js";
var typed = (reason) => ({ type: "typed", reason });
var grounded = (reason) => ({ type: "grounded", reason });
var UNSUPPORTED = grounded("unsupportedBlock");
var R = DOCUMENT_OP_REFUSAL_REASONS;
var COMPILER_REFUSAL_DISPOSITIONS = {
  [R.PENDING_RUN_PROPERTY_CHANGE]: typed("pendingRunPropertyChange"),
  [R.PENDING_PARAGRAPH_PROPERTY_CHANGE]: typed("pendingParagraphPropertyChange"),
  [R.JOIN_INTO_PENDING_TABLE]: typed("pendingTableInsertion"),
  [R.PENDING_TABLE_CHANGE]: typed("pendingTableChange"),
  [R.PENDING_GRID_CHANGE]: typed("pendingTableChange"),
  [R.PENDING_BREAK_TAKEOVER]: typed("pendingParagraphMarkDeletion"),
  [R.PENDING_PARAGRAPH_MARK_DELETION]: typed("pendingParagraphMarkDeletion"),
  [R.PENDING_PARAGRAPH_MARK_INSERTION]: typed("pendingParagraphMarkInsertion"),
  [R.PENDING_PARAGRAPH_JOIN]: typed("pendingParagraphMarkDeletion"),
  [R.UNSUPPORTED_SCHEMA]: UNSUPPORTED,
  [R.BLOCK_NOT_FOUND]: grounded("missingBlock"),
  [R.INVALID_OPERATION]: UNSUPPORTED,
  [R.NO_CHANGE]: typed("noopOperation"),
  [R.DEPENDENT_RECORDS]: UNSUPPORTED,
  [R.INVALID_OFFSET]: UNSUPPORTED,
  [R.CROSS_BLOCK_RANGE]: UNSUPPORTED,
  [R.SPLITS_SURROGATE_PAIR]: grounded("splitsCharacter"),
  [R.INVALID_TEXT]: UNSUPPORTED,
  [R.INVALID_BLOCK_ID]: UNSUPPORTED,
  [R.ID_COLLISION]: UNSUPPORTED,
  [R.NOT_ADJACENT]: UNSUPPORTED,
  [R.SECTION_BOUNDARY]: UNSUPPORTED,
  [R.INSIDE_TRACKED_DELETION]: UNSUPPORTED,
  [R.NEEDS_NEW_IDS]: UNSUPPORTED,
  [R.INVALID_NEW_ID]: UNSUPPORTED,
  [R.SHARED_ID]: UNSUPPORTED,
  [R.STALE]: grounded("staleRange"),
  [R.STRUCTURE_MISMATCH]: UNSUPPORTED,
  [R.EMPTY_CONTENT]: UNSUPPORTED,
  [R.EMPTY_BLOCK_LIST]: UNSUPPORTED,
  [R.REVISION_CONFLICT]: UNSUPPORTED,
  [R.CONTAINER_FINAL_MARK]: UNSUPPORTED,
  [R.INSIDE_INLINE_CONTROL]: UNSUPPORTED,
  [R.UNTRACKABLE]: UNSUPPORTED,
  [R.TABLE_SNAPSHOT_PRESENCE]: UNSUPPORTED,
  [R.UNRECORDABLE_LINK_SUGGESTION]: UNSUPPORTED,
  [R.NO_REVISION_RECORD]: UNSUPPORTED,
  [R.MISSING_BLOCK_ID]: UNSUPPORTED,
  [R.DUPLICATE_BLOCK_ID]: UNSUPPORTED,
  [R.DUPLICATE_RECORD_ID]: UNSUPPORTED,
  [R.SECTIONS_OUT_OF_STEP]: grounded("staleRange"),
  [R.EMPTY_RECORD]: UNSUPPORTED
};
var compilerRefusalSkip = ({
  reason,
  message
}) => {
  const disposition = COMPILER_REFUSAL_DISPOSITIONS[reason];
  switch (disposition.type) {
    case "typed":
      return { reason: disposition.reason, message };
    case "grounded":
      return {
        reason: disposition.reason,
        message,
        refusal: groundForDocumentOpRefusal(reason)
      };
    default: {
      const unreachable = disposition;
      return unreachable;
    }
  }
};
export {
  compilerRefusalSkip
};
