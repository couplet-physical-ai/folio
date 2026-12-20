// src/docx/canonicalSave.ts
import { Result, TaggedError } from "better-result";
import {
  idKey,
  packageParagraphIds,
  withoutPendingSuggestions
} from "@stll/docx-core/ops";
import { withoutUnreferencedNotes } from "../prosemirror/noteReferenceReview.js";
import {
  FOLIO_DOCX_SERIALIZATION_MODE
} from "../types/docxSerialization.js";
import { canonicalJson } from "../utils/canonicalJson.js";
import { repackWithCanonicalStoryRemovals } from "./canonicalStoryRepack.js";
import { withSourceCommentReferenceRuns } from "./commentReferenceRuns.js";
import {
  copyHeaderFooterBaselineHandles,
  getDocumentSourceBaseline
} from "./headerFooterVerbatim.js";
import { withNormalizedSourceParts } from "./normalizedSourceParts.js";
import { resolveSelectiveSaveFlags } from "./selectiveSaveFlags.js";
import { withoutUnusedSessionLists } from "./sessionListPruning.js";
import { withoutUnreferencedHeaderFooters } from "./unreferencedHeaderFooters.js";
var CanonicalSaveDiagnosticErrorBase = TaggedError("CanonicalSaveDiagnosticError");

class CanonicalSaveDiagnosticError extends CanonicalSaveDiagnosticErrorBase {
}
var canonicalSaveDiagnosticError = (diagnostic) => new CanonicalSaveDiagnosticError({
  diagnostic,
  message: `Canonical save used a fidelity fallback: ${diagnostic.type} (${diagnostic.part}).`
});
var CanonicalSaveRepackRefusedErrorBase = TaggedError("CanonicalSaveRepackRefusedError");

class CanonicalSaveRepackRefusedError extends CanonicalSaveRepackRefusedErrorBase {
}
var withSaveBaseline = (document, { buffer, document: baseline }) => {
  const rebaseParts = (parts, sources) => parts === undefined ? undefined : new Map([...parts].map(([rId, part]) => {
    const rebased = { ...part };
    delete rebased.verbatimXml;
    delete rebased.verbatimFingerprint;
    const source = sources?.get(rId);
    if (source?.verbatimXml !== undefined)
      rebased.verbatimXml = source.verbatimXml;
    if (source?.verbatimFingerprint !== undefined)
      rebased.verbatimFingerprint = source.verbatimFingerprint;
    return [rId, rebased];
  }));
  const headers = rebaseParts(document.package.headers, baseline.package.headers);
  const footers = rebaseParts(document.package.footers, baseline.package.footers);
  const rebased = {
    ...document,
    originalBuffer: buffer,
    package: {
      ...document.package,
      document: { ...document.package.document },
      ...headers === undefined ? {} : { headers },
      ...footers === undefined ? {} : { footers }
    }
  };
  copyHeaderFooterBaselineHandles(rebased, baseline);
  return rebased;
};
var paragraphRecordsById = (document) => {
  const out = new Map;
  const visit = (value) => {
    if (typeof value !== "object" || value === null)
      return;
    if (Array.isArray(value)) {
      for (const item of value)
        visit(item);
      return;
    }
    if (value instanceof Map) {
      for (const item of value.values())
        visit(item);
      return;
    }
    if ("type" in value && value.type === "paragraph" && "paraId" in value) {
      const { paraId } = value;
      if (typeof paraId === "string")
        out.set(idKey(paraId), { paraId, record: value });
    }
    for (const field of Object.values(value))
      visit(field);
  };
  visit({
    ...document.package,
    document: { ...document.package.document, sections: undefined }
  });
  return out;
};
var paragraphsRewritten = ({
  before,
  after
}) => {
  const previous = paragraphRecordsById(before);
  const out = [];
  for (const [key, { paraId, record }] of paragraphRecordsById(after)) {
    const prior = previous.get(key)?.record;
    if (prior === record)
      continue;
    if (prior !== undefined && canonicalJson(prior) === canonicalJson(record))
      continue;
    out.push(paraId);
  }
  return out;
};
var serializeCanonicalSave = async ({
  snapshot,
  repack: repackPolicy = "allow",
  options,
  featureFlags
}) => {
  const withoutSuggestions = withoutPendingSuggestions(snapshot.document);
  if (withoutSuggestions.isErr())
    throw withoutSuggestions.error;
  const document = withoutUnusedSessionLists(withoutUnreferencedHeaderFooters(withoutUnreferencedNotes(withoutSuggestions.value, snapshot.heldUnreferencedNotes), snapshot.referencedHeaderFootersAtOpen));
  const heldBack = new Set;
  if (withoutSuggestions.value !== snapshot.document) {
    const kept = new Set(packageParagraphIds(withoutSuggestions.value.package).map(idKey));
    for (const id of packageParagraphIds(snapshot.document.package))
      if (!kept.has(idKey(id)))
        heldBack.add(idKey(id));
  }
  const rejectionRewrote = withoutSuggestions.value === snapshot.document ? [] : paragraphsRewritten({
    before: snapshot.document,
    after: withoutSuggestions.value
  });
  const written = snapshot.saveBaseline === undefined ? document : withSaveBaseline(document, snapshot.saveBaseline);
  const baseline = written.originalBuffer;
  const flags = resolveSelectiveSaveFlags(featureFlags);
  const diagnostics = [];
  const onDiagnostic = (diagnostic) => {
    if (!diagnostics.some((existing) => existing.type === diagnostic.type && existing.part === diagnostic.part))
      diagnostics.push(diagnostic);
  };
  const { repackDocx, createDocx, withNotePartsFromSource } = await import("./rezip.js");
  const noteChanges = snapshot.noteParagraphs;
  const sourceNoteChanges = new Set(noteChanges.changedSinceSource.map(idKey));
  const unchangedNotes = new Set(noteChanges.touched.map(idKey).filter((id) => !sourceNoteChanges.has(id)));
  const restored = new Set(snapshot.restoredSinceSource.map(idKey));
  const changedBlockIds = snapshot.saveBaseline === undefined ? snapshot.changedBlockIds.filter((id) => !unchangedNotes.has(idKey(id)) && !restored.has(idKey(id))) : snapshot.changedBlockIds;
  const changedNoteParaIds = new Set(snapshot.saveBaseline === undefined ? noteChanges.changedSinceSource : noteChanges.touched);
  const useSelective = flags.selectiveSave && options?.mode !== FOLIO_DOCX_SERIALIZATION_MODE.full;
  let selectiveBuffer = null;
  if (baseline && (useSelective || flags.selectiveSaveTripwire)) {
    const { attemptSelectiveSave } = await import("./selectiveSave.js");
    selectiveBuffer = await attemptSelectiveSave(written, baseline, {
      bodyAuthority: "canonical",
      changedParaIds: new Set([
        ...changedBlockIds.filter((id) => !heldBack.has(idKey(id))),
        ...rejectionRewrote
      ]),
      structuralChange: snapshot.structure === "changed",
      hasUntrackedChanges: false,
      maxBytes: flags.selectiveSaveMaxBytes,
      onDiagnostic,
      onSelectiveDecline: options?.onSelectiveDecline
    });
    if (useSelective && !selectiveBuffer)
      onDiagnostic({ type: "selectiveSaveRefused", part: "word/document.xml" });
  }
  if (repackPolicy === "refuse" && !(useSelective && selectiveBuffer))
    throw new CanonicalSaveRepackRefusedError({
      message: "The save needs a repack of the package, which was refused."
    });
  const repack = () => {
    if (baseline && getDocumentSourceBaseline(written).type === "missing")
      onDiagnostic({
        type: "sourceReplayUnavailable",
        part: "word/document.xml"
      });
    return baseline ? repackWithCanonicalStoryRemovals({
      document: written,
      repack: () => repackDocx(written, {
        onDiagnostic,
        bodyAuthority: "canonical",
        changedNoteParaIds
      })
    }) : createDocx(written, { onDiagnostic, bodyAuthority: "canonical" });
  };
  let buffer = useSelective ? selectiveBuffer : null;
  let fullBuffer = null;
  if (!buffer) {
    fullBuffer = await repack();
    buffer = fullBuffer;
  } else if (flags.selectiveSaveTripwire) {
    const full = await Result.tryPromise({
      try: repack,
      catch: (error) => error
    });
    if (full.isOk())
      fullBuffer = full.value;
  }
  const path = fullBuffer === buffer ? "full-repack" : "selective";
  const source = document.originalBuffer;
  if (snapshot.saveBaseline !== undefined && source !== undefined && noteChanges.touched.length > 0)
    buffer = await withNotePartsFromSource({
      document: written,
      source,
      saved: buffer,
      changedNoteParaIds: new Set(noteChanges.changedSinceSource)
    });
  let tripwireResult = null;
  if (flags.selectiveSaveTripwire && fullBuffer) {
    const { compareSelectiveVsFull } = await import("./selectiveSaveTripwire.js");
    const capturedFullBuffer = fullBuffer;
    const compared = await Result.tryPromise({
      try: () => compareSelectiveVsFull(selectiveBuffer, capturedFullBuffer),
      catch: (error) => error
    });
    if (compared.isOk())
      tripwireResult = compared.value;
  }
  for (const diagnostic of diagnostics)
    options?.onDiagnostic?.(diagnostic);
  options?.onSerializationPath?.(path);
  return {
    buffer: await withNormalizedSourceParts(source === undefined ? buffer : await withSourceCommentReferenceRuns(buffer, source), snapshot.document),
    path,
    document,
    version: snapshot.version,
    diagnostics,
    tripwireResult
  };
};
export {
  CanonicalSaveDiagnosticError,
  CanonicalSaveRepackRefusedError,
  canonicalSaveDiagnosticError,
  serializeCanonicalSave
};
