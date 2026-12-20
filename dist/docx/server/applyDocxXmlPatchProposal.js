// src/docx/server/applyDocxXmlPatchProposal.ts
import { panic, TaggedError } from "better-result";
import { createHash } from "node:crypto";
import { readDocxZip } from "@stll/docx-core/zip";
import { loadDocxArchive } from "./boundedArchive.js";
import {
  evaluateDocxXmlPatchProposal,
  FOLIO_DOCX_XML_PATCH_PROPOSAL_PROFILE,
  InvalidFolioDocxXmlPatchProposalError,
  parseFolioDocxXmlPatchProposal
} from "./evaluateDocxXmlPatchProposal.js";
import {
  FOLIO_DOCX_CONFORMANCE_PROFILE,
  validateDocxConformance
} from "./validateDocxConformance.js";
var FOLIO_DOCX_XML_PATCH_APPLICATION_VERSION = 1;
var FOLIO_DOCX_XML_PATCH_APPLICATION_PROFILE = "folio-xml-patch-application-v1";
var isConformantReport = (report) => report.status === "conformant";
var UnsupportedFolioDocxXmlPatchApplicationProfileErrorBase = TaggedError("UnsupportedFolioDocxXmlPatchApplicationProfileError");

class UnsupportedFolioDocxXmlPatchApplicationProfileError extends UnsupportedFolioDocxXmlPatchApplicationProfileErrorBase {
}
var FolioDocxXmlPatchApplicationErrorBase = TaggedError("FolioDocxXmlPatchApplicationError");

class FolioDocxXmlPatchApplicationError extends FolioDocxXmlPatchApplicationErrorBase {
}
var sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");
var snapshotInput = (bytes) => Uint8Array.from(bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes));
var snapshotArchiveOptions = (archive) => {
  if (archive === undefined) {
    return;
  }
  const { xmlLimits, ...byteLimits } = archive;
  return {
    ...byteLimits,
    ...xmlLimits === undefined ? {} : { xmlLimits: { ...xmlLimits } }
  };
};
var snapshotProposalLimits = (limits) => {
  if (limits === undefined) {
    return;
  }
  return {
    ...limits.maxReplacements === undefined ? {} : { maxReplacements: limits.maxReplacements },
    ...limits.maxPartBytes === undefined ? {} : { maxPartBytes: limits.maxPartBytes },
    ...limits.maxTotalBytes === undefined ? {} : { maxTotalBytes: limits.maxTotalBytes }
  };
};
var evaluateProposal = async ({
  bytes,
  proposal,
  allowedParts,
  archive,
  limits
}) => await evaluateDocxXmlPatchProposal({
  bytes,
  proposal,
  allowedParts,
  ...archive === undefined ? {} : { archive },
  ...limits === undefined ? {} : { limits }
});
var proposalRejected = ({
  evaluation
}) => ({
  version: FOLIO_DOCX_XML_PATCH_APPLICATION_VERSION,
  profile: FOLIO_DOCX_XML_PATCH_APPLICATION_PROFILE,
  status: "proposal-rejected",
  producesOutput: false,
  evaluation,
  conformance: null,
  receipt: null
});
var verifyArchiveContents = async (bytes, options) => {
  let archive;
  try {
    archive = await loadDocxArchive(bytes, options);
  } catch (cause) {
    throw new FolioDocxXmlPatchApplicationError({
      message: "The evaluated package could not be verified within the archive limits.",
      stage: "verify",
      cause
    });
  }
  for (const entry of archive.entryMetadata.toSorted(({ path: left }, { path: right }) => left < right ? -1 : Number(left > right))) {
    try {
      const content = await archive.readEntryUint8(entry.path);
      if (content === null) {
        throw new FolioDocxXmlPatchApplicationError({
          message: "An archive entry disappeared during verification.",
          stage: "verify",
          part: entry.path
        });
      }
    } catch (cause) {
      if (cause instanceof FolioDocxXmlPatchApplicationError) {
        throw cause;
      }
      throw new FolioDocxXmlPatchApplicationError({
        message: "An archive entry could not be verified within the configured limits.",
        stage: "verify",
        part: entry.path,
        cause
      });
    }
  }
};
var applyReplacements = async ({
  bytes,
  proposal
}) => {
  let zip;
  try {
    zip = await readDocxZip(bytes);
  } catch (cause) {
    throw new FolioDocxXmlPatchApplicationError({
      message: "The evaluated package could not be loaded for replacement.",
      stage: "load",
      cause
    });
  }
  for (const replacement of proposal.replacements) {
    const current = zip.entry(replacement.path);
    if (current === undefined) {
      throw new FolioDocxXmlPatchApplicationError({
        message: "An evaluated package part was unavailable during replacement.",
        stage: "replace"
      });
    }
    zip.set(replacement.path, replacement.replacementXml, {
      modified: current.modified
    });
  }
  try {
    return await zip.generate({ level: 6 });
  } catch (cause) {
    throw new FolioDocxXmlPatchApplicationError({
      message: "The replacement package could not be generated.",
      stage: "generate",
      cause
    });
  }
};
var outputRejected = ({
  evaluation,
  conformance
}) => ({
  version: FOLIO_DOCX_XML_PATCH_APPLICATION_VERSION,
  profile: FOLIO_DOCX_XML_PATCH_APPLICATION_PROFILE,
  status: "output-rejected",
  producesOutput: false,
  evaluation,
  conformance,
  receipt: null
});
var applied = ({
  input,
  output,
  evaluation,
  conformance
}) => ({
  version: FOLIO_DOCX_XML_PATCH_APPLICATION_VERSION,
  profile: FOLIO_DOCX_XML_PATCH_APPLICATION_PROFILE,
  status: "applied",
  producesOutput: true,
  evaluation,
  conformance,
  receipt: {
    version: FOLIO_DOCX_XML_PATCH_APPLICATION_VERSION,
    profile: FOLIO_DOCX_XML_PATCH_APPLICATION_PROFILE,
    proposalProfile: FOLIO_DOCX_XML_PATCH_PROPOSAL_PROFILE,
    validationProfile: FOLIO_DOCX_CONFORMANCE_PROFILE,
    input: {
      sha256: sha256(input),
      byteLength: input.byteLength
    },
    output: {
      sha256: sha256(output),
      byteLength: output.byteLength
    },
    replacements: evaluation.replacements
  },
  bytes: output
});
var applyDocxXmlPatchProposal = async ({
  bytes,
  proposal: rawProposal,
  allowedParts,
  validationProfile,
  archive,
  limits
}) => {
  if (validationProfile !== FOLIO_DOCX_CONFORMANCE_PROFILE) {
    throw new UnsupportedFolioDocxXmlPatchApplicationProfileError({
      message: "The requested package validation profile is not supported.",
      profile: validationProfile
    });
  }
  const input = snapshotInput(bytes);
  const policyAllowedParts = [...allowedParts];
  const policyArchive = snapshotArchiveOptions(archive);
  const policyLimits = snapshotProposalLimits(limits);
  let proposal;
  try {
    proposal = parseFolioDocxXmlPatchProposal(rawProposal);
  } catch (error) {
    if (!(error instanceof InvalidFolioDocxXmlPatchProposalError)) {
      throw error;
    }
    const evaluation = await evaluateProposal({
      bytes: input,
      proposal: rawProposal,
      allowedParts: policyAllowedParts,
      archive: policyArchive,
      limits: policyLimits
    });
    if (evaluation.status !== "rejected") {
      return panic("An invalid XML proposal produced an accepted evaluation");
    }
    return proposalRejected({ evaluation });
  }
  const evaluation = await evaluateProposal({
    bytes: input,
    proposal,
    allowedParts: policyAllowedParts,
    archive: policyArchive,
    limits: policyLimits
  });
  if (evaluation.status === "rejected") {
    return proposalRejected({ evaluation });
  }
  await verifyArchiveContents(input, policyArchive);
  const output = await applyReplacements({ bytes: input, proposal });
  const conformance = await validateDocxConformance(output, {
    ...policyArchive === undefined ? {} : { archive: policyArchive }
  });
  if (!isConformantReport(conformance)) {
    return outputRejected({ evaluation, conformance });
  }
  return applied({ input, output, evaluation, conformance });
};
export {
  FOLIO_DOCX_XML_PATCH_APPLICATION_PROFILE,
  FOLIO_DOCX_XML_PATCH_APPLICATION_VERSION,
  FolioDocxXmlPatchApplicationError,
  UnsupportedFolioDocxXmlPatchApplicationProfileError,
  applyDocxXmlPatchProposal
};
