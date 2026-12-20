// src/redline.ts
import { panic, TaggedError } from "better-result";
import {
  FolioDocxReviewer,
  getFolioDocxComparisonAccess,
  isFolioResolvedReviewedView
} from "./ai-edits/headless.js";
import {
  applyComparison,
  parseComparison,
  planComparison,
  serializeComparison
} from "./compare/compare.js";
import { MISSING_NOTE_DETAIL } from "./compare/inline-atoms.js";
import {
  CompareDocxOperationLimitError,
  CompareDocxRoundTripError
} from "./compare/types.js";
import {
  resolveFolioDocumentPrivacyTransforms,
  rewriteDocxMetadataPrivacy
} from "./docx/metadataPrivacy.js";
import { GenerateRedlineDocxOperationLimitError } from "./redlineOperationLimit.js";
var GenerateRedlineDocxResourceImportErrorBase = TaggedError("GenerateRedlineDocxResourceImportError");
var InvalidGenerateRedlineDocxOptionsErrorBase = TaggedError("InvalidGenerateRedlineDocxOptionsError");

class InvalidGenerateRedlineDocxOptionsError extends InvalidGenerateRedlineDocxOptionsErrorBase {
}

class GenerateRedlineDocxResourceImportError extends GenerateRedlineDocxResourceImportErrorBase {
}
var resolveInputView = (value, option) => {
  if (value === undefined) {
    return "final";
  }
  if (!isFolioResolvedReviewedView(value)) {
    throw new InvalidGenerateRedlineDocxOptionsError({
      message: `${option} must be original or final.`,
      option,
      receivedValue: value
    });
  }
  return value;
};
var packageInView = async (buffer, view, session) => {
  if (view === "final")
    return buffer;
  const reviewer = await FolioDocxReviewer.fromBuffer(buffer, {
    ...session === undefined ? {} : { session }
  });
  for (const { handle } of reviewer.listStories()) {
    if (!reviewer.resolveReviewedStory({ story: handle, view })) {
      panic("A listed story could not be resolved");
    }
  }
  return await reviewer.toBuffer();
};
var UNPROCESSED_REASON = {
  "story-missing-in-base": "missing-base-story",
  "story-missing-in-target": "missing-revised-story",
  "story-not-editable": "story-not-editable",
  "unsupported-content": "unsupported-content"
};
var clearedStyleWarnings = ({
  reviewer,
  targetReviewer,
  pairs
}) => {
  const definedStyles = (side) => new Set(getFolioDocxComparisonAccess(side).styleDefinitions()?.styles.map(({ styleId }) => styleId));
  const baseStyles = definedStyles(reviewer);
  const revisedStyles = definedStyles(targetReviewer);
  return pairs.flatMap(({ baseStory, targetStory }) => {
    const snapshot = targetReviewer.snapshotStory(targetStory);
    if (!snapshot)
      return [];
    return snapshot.blocks.flatMap((block) => {
      if (block.kind === "diagnostic")
        return [];
      const { styleId } = block;
      const anchor = snapshot.anchors[block.id];
      if (styleId === undefined || anchor === undefined || revisedStyles.has(styleId) || !baseStyles.has(styleId))
        return [];
      return [
        {
          paragraphPosition: anchor.from,
          story: baseStory,
          kind: "style",
          id: styleId
        }
      ];
    });
  });
};
var limitError = () => new GenerateRedlineDocxOperationLimitError({
  message: "The document comparison exceeds the generated operation limit."
});
var generateRedlineDocx = async (base, revised, options = {}) => {
  const baseView = resolveInputView(options.baseView, "baseView");
  const revisedView = resolveInputView(options.revisedView, "revisedView");
  const privacyTransforms = resolveFolioDocumentPrivacyTransforms(options.privacy?.transforms ?? []);
  const { session } = options;
  const [baseInput, revisedInput] = await Promise.all([
    packageInView(base, baseView, session),
    packageInView(revised, revisedView, session)
  ]);
  const parsed = await parseComparison(baseInput, revisedInput, {
    author: options.author ?? "folio compare",
    timestamp: options.timestamp ?? new Date().toISOString(),
    ...session === undefined ? {} : { session }
  });
  if (parsed.isErr())
    throw parsed.error;
  const { styleImportFailure, numberingStage } = parsed.value;
  if (styleImportFailure !== undefined || numberingStage === "conflict") {
    const detail = styleImportFailure ?? "target numbering definitions cannot be imported without changing existing references";
    throw new GenerateRedlineDocxResourceImportError({
      message: `The revised style/numbering closure cannot be imported: ${detail}`,
      detail
    });
  }
  const planned = planComparison(parsed.value);
  if (planned.isErr())
    throw limitError();
  const applied = applyComparison(parsed.value, planned.value);
  if (applied.isErr()) {
    throw CompareDocxOperationLimitError.is(applied.error) ? limitError() : applied.error;
  }
  const { verification } = applied.value;
  const missingNote = verification.status === "unverified" ? verification.failures.find(({ detail }) => detail === MISSING_NOTE_DETAIL) : undefined;
  if (missingNote !== undefined && verification.status === "unverified") {
    throw new CompareDocxRoundTripError({
      message: `The generated tracked changes do not satisfy ${missingNote.invariant}: ${missingNote.detail}`,
      story: missingNote.story,
      invariant: missingNote.invariant,
      cause: missingNote.cause,
      failures: verification.failures
    });
  }
  const serialized = await serializeComparison(parsed.value, applied.value);
  if (serialized.isErr())
    throw serialized.error;
  const privacyResult = privacyTransforms.length === 0 ? {
    buffer: serialized.value,
    privacyReport: {
      appliedTransforms: [],
      removedMetadataProperties: []
    }
  } : await rewriteDocxMetadataPrivacy(serialized.value, {
    transforms: privacyTransforms
  });
  return {
    buffer: privacyResult.buffer,
    applied: [...applied.value.applied],
    skipped: [...applied.value.skipped],
    referenceWarnings: clearedStyleWarnings(parsed.value),
    unprocessedStories: parsed.value.unsupported.map(({ reason, baseStory, targetStory }) => ({
      baseStory,
      revisedStory: targetStory,
      reason: UNPROCESSED_REASON[reason]
    })),
    privacyReport: privacyResult.privacyReport,
    changes: applied.value.changes,
    verification
  };
};
export {
  GenerateRedlineDocxResourceImportError,
  InvalidGenerateRedlineDocxOptionsError,
  generateRedlineDocx
};
