// src/docx/paragraphPropertySource.ts
import { panic, TaggedError } from "better-result";
import {
  paragraphStatesItsFormatting,
  transferParagraphPropertySnapshot
} from "@stll/docx-core/ops";
import {
  modelParagraphFormattingEmission
} from "../internal/paragraphFormattingSerialization.js";
import { recordDocumentBuilt } from "../layout-engine/layoutInstrumentation.js";
import { readModel } from "../types/documentModel.js";
import { canonicalJson } from "../utils/canonicalJson.js";
import {
  copyHeaderFooterBaselineHandles,
  copyHeaderFooterPackageBaselines
} from "./headerFooterVerbatim.js";
import { copyNormalizedSourceParts } from "./normalizedSourceParts.js";
import { parseParagraphProperties } from "./paragraphProperties.js";
import { visitDocxParagraphs } from "./paragraphTraversal.js";
import {
  copyPositionalParagraphId,
  copyProsePositionalParagraphId,
  linkProsePositionalParagraphId
} from "./unnamedParagraphIds.js";
import { parseXmlDocument } from "./xmlParser.js";
var sealedFacts = new WeakSet;
var refuseFactChange = (what) => {
  panic(`A paragraph fact (${what}) changed after a reader kept it.`);
};
var sealParagraphFacts = (paragraph) => {
  sealedFacts.add(paragraph);
};

class KeptFacts {
  table = new WeakMap;
  get(key) {
    return this.table.get(key);
  }
  has(key) {
    return this.table.has(key);
  }
  set(key, value) {
    if (this.table.has(key) && this.table.get(key) === value)
      return;
    if (sealedFacts.has(key))
      refuseFactChange("table entry");
    this.table.set(key, value);
  }
}

class KeptFlags {
  flags = new WeakSet;
  has(key) {
    return this.flags.has(key);
  }
  add(key) {
    if (this.flags.has(key))
      return;
    if (sealedFacts.has(key))
      refuseFactChange("flag");
    this.flags.add(key);
  }
}
var keepHandle = (paragraph, key, descriptor) => {
  const current = Object.getOwnPropertyDescriptor(paragraph, key);
  if (descriptor === undefined) {
    if (current === undefined)
      return;
    if (sealedFacts.has(paragraph))
      refuseFactChange(`handle removal ${String(key.description)}`);
    Reflect.deleteProperty(paragraph, key);
  } else {
    if (current !== undefined && current.value === descriptor.value)
      return;
    if (sealedFacts.has(paragraph))
      refuseFactChange(`handle ${String(key.description)}`);
    Object.defineProperty(paragraph, key, descriptor);
  }
};
var paragraphPropertySourceEmissionFingerprint = /* @__PURE__ */ Symbol("paragraphPropertySourceEmissionFingerprint");
var paragraphPropertySourceIndentationBaseline = /* @__PURE__ */ Symbol("paragraphPropertySourceIndentationBaseline");
var INDENTATION_FIELDS = [
  "indentLeft",
  "indentRight",
  "indentFirstLine",
  "hangingIndent"
];
var paragraphPropertyCapture = /* @__PURE__ */ Symbol("paragraphPropertyCapture");
var paragraphIndentationProjection = /* @__PURE__ */ Symbol("paragraphIndentationProjection");
var indentationProjections = new KeptFacts;
var assignedIndentationProjections = new KeptFlags;
var indentationProjectionFor = (paragraph) => {
  const handle = Object.getOwnPropertyDescriptor(paragraph, paragraphIndentationProjection)?.value;
  return typeof handle === "object" && handle !== null ? indentationProjections.get(handle) : undefined;
};
var sameParagraphIndentationProjection = ({
  left,
  right
}) => {
  const a = indentationProjectionFor(left);
  const b = indentationProjectionFor(right);
  if (a === undefined || b === undefined)
    return a === b;
  return INDENTATION_FIELDS.every((key) => a.effective[key] === b.effective[key] && a.authored[key] === b.authored[key]);
};
var copyParagraphIndentationProjection = ({
  target,
  source
}) => {
  if (assignedIndentationProjections.has(target) || Object.hasOwn(target, paragraphIndentationProjection))
    return;
  const descriptor = Object.getOwnPropertyDescriptor(source, paragraphIndentationProjection);
  if (descriptor && indentationProjectionFor(source)) {
    keepHandle(target, paragraphIndentationProjection, descriptor);
  }
};
var restoreParagraphIndentationProjection = ({
  target,
  source
}) => {
  const descriptor = indentationProjectionFor(source) === undefined ? undefined : Object.getOwnPropertyDescriptor(source, paragraphIndentationProjection);
  keepHandle(target, paragraphIndentationProjection, descriptor);
  assignedIndentationProjections.add(target);
};
var indentationFields = (formatting) => ({
  indentLeft: formatting?.indentLeft,
  indentRight: formatting?.indentRight,
  indentFirstLine: formatting?.indentFirstLine,
  hangingIndent: formatting?.hangingIndent
});
var assignParagraphIndentationProjection = ({
  paragraph,
  authored,
  inherited
}) => {
  assignedIndentationProjections.add(paragraph);
  const effective = { ...inherited, ...indentationFields(authored) };
  for (const key of INDENTATION_FIELDS) {
    if (authored?.[key] === undefined) {
      const value = inherited[key];
      if (value === undefined)
        Reflect.deleteProperty(effective, key);
      else
        Object.assign(effective, { [key]: value });
    }
  }
  if (authored?.indentFirstLine !== undefined && authored.hangingIndent === undefined) {
    Reflect.deleteProperty(effective, "hangingIndent");
  }
  if (sealedFacts.has(paragraph))
    refuseFactChange("indentation formatting");
  paragraph.formatting = { ...authored, ...effective };
  if (Object.keys(paragraph.formatting).length === 0)
    delete paragraph.formatting;
  if (Object.values(effective).every((value) => value === undefined) || getParagraphPropertySource(paragraph) === undefined && INDENTATION_FIELDS.every((key) => effective[key] === authored?.[key])) {
    keepHandle(paragraph, paragraphIndentationProjection, undefined);
    return;
  }
  const handle = Object.freeze({});
  indentationProjections.set(handle, Object.freeze({
    effective: Object.freeze(indentationFields(paragraph.formatting)),
    authored: Object.freeze(indentationFields(authored))
  }));
  keepHandle(paragraph, paragraphIndentationProjection, {
    value: handle,
    enumerable: true,
    configurable: true
  });
};
var paragraphPropertyCaptures = new KeptFacts;
var paragraphSourceRecordKinds = new KeptFacts;
var captureForParagraph = (paragraph) => {
  const handle = Object.getOwnPropertyDescriptor(paragraph, paragraphPropertyCapture)?.value;
  if (!Object.hasOwn(paragraph, paragraphPropertyCapture))
    return paragraphPropertyCaptures.get(paragraph);
  return typeof handle === "object" && handle !== null ? paragraphPropertyCaptures.get(handle) : undefined;
};
var attachParagraphCapture = (paragraph, capture) => {
  const handle = Object.freeze({});
  paragraphPropertyCaptures.set(handle, capture);
  keepHandle(paragraph, paragraphPropertyCapture, {
    value: handle,
    enumerable: true,
    configurable: true
  });
};
var paragraphFormattingEmissionFingerprint = (emission) => canonicalJson(emission);
var ownedParagraphPropertySource = (paragraph, xml) => {
  return Object.freeze({
    xml,
    [paragraphPropertySourceIndentationBaseline]: Object.freeze({
      indentLeft: paragraph.formatting?.indentLeft,
      indentRight: paragraph.formatting?.indentRight,
      indentFirstLine: paragraph.formatting?.indentFirstLine,
      hangingIndent: paragraph.formatting?.hangingIndent
    }),
    [paragraphPropertySourceEmissionFingerprint]: paragraphFormattingEmissionFingerprint(modelParagraphFormattingEmission(paragraph.formatting))
  });
};
var proseParagraphSourceOwners = new WeakMap;
var paragraphPropertySourceCandidates = new KeptFacts;
var paragraphPropertySourceTransferIds = new KeptFacts;
var paragraphPropertySourceTokens = new KeptFacts;
var documentParagraphPropertySourceBindingBrand = /* @__PURE__ */ Symbol("documentParagraphPropertySourceBinding");
var documentParagraphPropertySourceBinding = /* @__PURE__ */ Symbol("paragraphPropertySourceBinding");
var PROSE_PARAGRAPH_SOURCE_TOKEN_ATTR = "_docxParagraphSourceToken";
var PARAGRAPH_SOURCE_JOIN_RULES = {
  [PROSE_PARAGRAPH_SOURCE_TOKEN_ATTR]: "next"
};
var PROSE_PARAGRAPH_SOURCE_CONTRACT_ATTR = "_docxParagraphSourceContract";
var TABLE_CELL_PARAGRAPH_SOURCE_BINDING_ATTR = "_docxParagraphSourceBinding";
var PARAGRAPH_SOURCE_TOKEN_VERSION = "folio-ppr-v1";
var PARAGRAPH_SOURCE_TOKEN_PREFIX = "p1d";
var SHA256_HEX = /^[0-9a-f]{64}$/;
var SOURCE_TOKEN = /^p1d:([0-9a-f]{32}):(0|[1-9a-z][0-9a-z]*)$/;
var PARAGRAPH_PROPERTY_SOURCE_VALIDATION_CODES = [
  "contract_mismatch",
  "duplicate_token",
  "invalid_token",
  "unknown_token"
];
var TABLE_CELL_PARAGRAPH_SOURCE_PAYLOAD_ERROR_CLASSIFICATIONS = [
  "complexity_limit",
  "cyclic_or_aliased_graph",
  "depth_limit",
  "expected_array",
  "expected_block",
  "expected_cell",
  "expected_inline_content",
  "expected_paragraph",
  "expected_record",
  "expected_row",
  "invalid_binding",
  "invalid_block_type",
  "invalid_cell_type",
  "invalid_graph_value",
  "invalid_inline_content_type",
  "invalid_paragraph_type",
  "invalid_row_type",
  "malformed_source_token"
];
var ParagraphPropertySourceValidationErrorBase = TaggedError("ParagraphPropertySourceValidationError");

class ParagraphPropertySourceValidationError extends ParagraphPropertySourceValidationErrorBase {
}
var contractForDigest = (sourceDigest) => {
  if (!SHA256_HEX.test(sourceDigest)) {
    panic("Paragraph-property source digest must be lowercase SHA-256 hex");
  }
  return `${PARAGRAPH_SOURCE_TOKEN_VERSION}:${sourceDigest}`;
};
var fingerprintFromContract = (contract) => {
  const prefix = `${PARAGRAPH_SOURCE_TOKEN_VERSION}:`;
  const digest = contract.startsWith(prefix) ? contract.slice(prefix.length) : "";
  return SHA256_HEX.test(digest) ? digest.slice(0, 32) : null;
};
var tokenForOrdinal = (contract, ordinal) => {
  const fingerprint = fingerprintFromContract(contract);
  if (!fingerprint) {
    panic("Cannot mint a paragraph-property token for an invalid source contract");
  }
  return `${PARAGRAPH_SOURCE_TOKEN_PREFIX}:${fingerprint}:${ordinal.toString(36)}`;
};
var isDocumentParagraphPropertySourceBinding = (value) => typeof value === "object" && value !== null && documentParagraphPropertySourceBindingBrand in value && value[documentParagraphPropertySourceBindingBrand] === true && "contract" in value && typeof value.contract === "string" && "sourceOwners" in value && value.sourceOwners instanceof Set && "sources" in value && value.sources instanceof Map;
var setDocumentParagraphPropertySourceBinding = (document, binding) => {
  if (!fingerprintFromContract(binding.contract)) {
    panic("Cannot attach an invalid paragraph-property source contract");
  }
  const existing = Object.hasOwn(document, documentParagraphPropertySourceBinding) ? Reflect.get(document, documentParagraphPropertySourceBinding) : undefined;
  if (existing === binding) {
    return;
  }
  if (!Reflect.defineProperty(document, documentParagraphPropertySourceBinding, {
    enumerable: true,
    value: binding
  })) {
    panic("Cannot attach the paragraph-property source contract to the document");
  }
};
var isParagraphPropertySourceToken = (token) => typeof token === "string" && SOURCE_TOKEN.test(token);
var paragraphPropertySourceTokenMatchesContract = (token, contract) => {
  if (!isParagraphPropertySourceToken(token)) {
    return false;
  }
  const match = SOURCE_TOKEN.exec(token);
  const fingerprint = fingerprintFromContract(contract);
  return match !== null && fingerprint !== null && match[1] === fingerprint;
};
var visitDocumentStoryParagraphs = (content, visit) => {
  visitDocxParagraphs({ documentBody: { content } }, visit);
};
var assignParagraphPropertySource = (paragraph, xml) => {
  attachParagraphCapture(paragraph, {
    source: ownedParagraphPropertySource(paragraph, xml),
    owner: paragraph
  });
};
var getParagraphPropertySource = (paragraph) => captureForParagraph(paragraph)?.source;
var directFormattingBySource = new WeakMap;
var formattingWithBaselineIndentation = (paragraph) => {
  const source = getParagraphPropertySource(paragraph);
  const projection = indentationProjectionFor(paragraph);
  if (source === undefined && projection === undefined)
    return paragraph.formatting;
  let direct = source === undefined ? undefined : directFormattingBySource.get(source);
  if (source !== undefined && direct === undefined) {
    direct = {
      formatting: parseParagraphProperties(parseXmlDocument(source.xml), null)
    };
    directFormattingBySource.set(source, direct);
  }
  const result = { ...paragraph.formatting };
  const baseline = projection?.effective ?? source?.[paragraphPropertySourceIndentationBaseline];
  if (baseline === undefined)
    return paragraph.formatting;
  const authored = projection?.authored ?? direct?.formatting;
  const firstLineChanged = paragraph.formatting?.indentFirstLine !== baseline.indentFirstLine || paragraph.formatting?.hangingIndent !== baseline.hangingIndent;
  for (const key of INDENTATION_FIELDS) {
    if ((key === "indentFirstLine" || key === "hangingIndent") && firstLineChanged)
      continue;
    if (paragraph.formatting?.[key] !== baseline[key])
      continue;
    Reflect.deleteProperty(result, key);
    const value = authored?.[key];
    if (value !== undefined)
      Object.assign(result, { [key]: value });
  }
  return Object.keys(result).length === 0 ? undefined : result;
};
var paragraphFormattingWithAuthoredIndentation = (paragraph) => paragraphStatesItsFormatting(paragraph) ? paragraph.formatting : formattingWithBaselineIndentation(paragraph);
var paragraphPropertySourceMatchesAuthoredIndentation = (paragraph) => {
  const source = getParagraphPropertySource(paragraph);
  if (source === undefined)
    return true;
  const authored = paragraphFormattingWithAuthoredIndentation(paragraph);
  const original = directFormattingBySource.get(source)?.formatting;
  const indentationEmission = (formatting) => {
    const indentation = {};
    for (const key of INDENTATION_FIELDS) {
      const value = formatting?.[key];
      if (value !== undefined)
        Object.assign(indentation, { [key]: value });
    }
    return modelParagraphFormattingEmission(indentation);
  };
  return canonicalJson(indentationEmission(authored)) === canonicalJson(indentationEmission(original));
};
var paragraphPropertySourceMatchesEmission = (source, emission) => source[paragraphPropertySourceEmissionFingerprint] === paragraphFormattingEmissionFingerprint(emission);
var copyParagraphPropertyCapture = (target, source) => {
  copyParagraphIndentationProjection({ target, source });
  const capture = captureForParagraph(source);
  if (capture) {
    const handle = Object.getOwnPropertyDescriptor(source, paragraphPropertyCapture);
    if (handle !== undefined)
      keepHandle(target, paragraphPropertyCapture, handle);
    else if (captureForParagraph(target) !== capture)
      attachParagraphCapture(target, capture);
  }
  const kind = paragraphPropertySourceTokens.has(source) || paragraphSourceRecordKinds.get(source) === "durable" ? "durable" : "capture-only";
  if (!paragraphSourceRecordKinds.has(target))
    paragraphSourceRecordKinds.set(target, kind);
};
var copyParagraphCaptureForTransport = (target, source) => {
  const capture = captureForParagraph(source);
  if (capture)
    paragraphPropertyCaptures.set(target, capture);
};
var copyParagraphPropertySource = (target, source) => {
  copyParagraphPropertyCapture(target, source);
  copyPositionalParagraphId(target, source);
  const transferId = paragraphPropertySourceTransferIds.get(source);
  if (transferId) {
    paragraphPropertySourceTransferIds.set(target, transferId);
  }
  const candidate = paragraphPropertySourceCandidates.get(source);
  if (candidate) {
    paragraphPropertySourceCandidates.set(target, candidate);
  }
  const token = paragraphPropertySourceTokens.get(source);
  if (token) {
    paragraphPropertySourceTokens.set(target, token);
  }
};
var reopenParagraph = (paragraph) => {
  const copy = { ...paragraph };
  const token = paragraphPropertySourceTokens.get(paragraph);
  if (token !== undefined)
    paragraphPropertySourceTokens.set(copy, token);
  const candidate = paragraphPropertySourceCandidates.get(paragraph);
  if (candidate !== undefined)
    paragraphPropertySourceCandidates.set(copy, candidate);
  const transferId = paragraphPropertySourceTransferIds.get(paragraph);
  if (transferId !== undefined)
    paragraphPropertySourceTransferIds.set(copy, transferId);
  const kind = paragraphSourceRecordKinds.get(paragraph);
  if (kind !== undefined)
    paragraphSourceRecordKinds.set(copy, kind);
  const capture = paragraphPropertyCaptures.get(paragraph);
  if (capture !== undefined)
    paragraphPropertyCaptures.set(copy, capture);
  if (assignedIndentationProjections.has(paragraph))
    assignedIndentationProjections.add(copy);
  const payload = decodedTableCellParagraphSourcePayloads.get(paragraph);
  if (payload !== undefined)
    decodedTableCellParagraphSourcePayloads.set(copy, payload);
  transferParagraphPropertySnapshot({ source: paragraph, target: copy });
  return copy;
};
var sameFacts = (left, right) => {
  const a = paragraphPropertySourceState(left);
  const b = paragraphPropertySourceState(right);
  return a.length === b.length && a.every((fact, index) => fact === b[index]);
};
var withCarriedFacts = ({
  target,
  source,
  indentation,
  copy
}) => {
  const carry = (paragraph) => {
    copy(paragraph);
    if (indentation === "restore")
      restoreParagraphIndentationProjection({ target: paragraph, source });
  };
  if (!sealedFacts.has(target)) {
    carry(target);
    return target;
  }
  const reopened = reopenParagraph(target);
  carry(reopened);
  return sameFacts(reopened, target) ? target : reopened;
};
var carryParagraphPropertySource = ({
  target,
  source,
  indentation = "derive"
}) => withCarriedFacts({
  target,
  source,
  indentation,
  copy: (paragraph) => copyParagraphPropertySource(paragraph, source)
});
var deriveParagraphPropertySource = ({
  target,
  source,
  indentation = "derive"
}) => withCarriedFacts({
  target,
  source,
  indentation,
  copy: (paragraph) => {
    if (!paragraphSourceRecordKinds.has(paragraph))
      paragraphSourceRecordKinds.set(paragraph, "capture-only");
    copyParagraphPropertyCapture(paragraph, source);
  }
});
var assignDocumentParagraphPropertySourceContract = (document, sourceDigest) => {
  const contract = contractForDigest(sourceDigest);
  const sources = new Map;
  let ordinal = 0;
  visitDocumentStoryParagraphs(document.package.document.content, (paragraph) => {
    const token = tokenForOrdinal(contract, ordinal);
    paragraphPropertySourceTokens.set(paragraph, token);
    paragraphSourceRecordKinds.set(paragraph, "durable");
    sources.set(token, paragraph);
    ordinal += 1;
  });
  setDocumentParagraphPropertySourceBinding(document, Object.freeze({
    [documentParagraphPropertySourceBindingBrand]: true,
    contract,
    sourceOwners: new Set(sources.values()),
    sources
  }));
};
var getDocumentParagraphPropertySourceBinding = (document) => {
  if (!Object.hasOwn(document, documentParagraphPropertySourceBinding)) {
    return;
  }
  const binding = Reflect.get(document, documentParagraphPropertySourceBinding);
  if (!isDocumentParagraphPropertySourceBinding(binding) || !fingerprintFromContract(binding.contract)) {
    panic("The document carries an invalid paragraph-property source contract");
  }
  return binding;
};
var getDocumentParagraphPropertySourceContract = (document) => getDocumentParagraphPropertySourceBinding(document)?.contract;
var copyDocumentParagraphPropertySources = (document) => {
  const sources = getDocumentParagraphPropertySourceBinding(document)?.sources;
  return sources ? new Map(sources) : undefined;
};
var paragraphPropertySourceBelongsToDocument = (paragraph, document) => {
  const owner = captureForParagraph(paragraph)?.owner;
  const binding = getDocumentParagraphPropertySourceBinding(document);
  return owner !== undefined && binding !== undefined && binding.sourceOwners.has(owner);
};
var getProseDocumentParagraphPropertySourceContract = (document) => {
  const contract = document.attrs[PROSE_PARAGRAPH_SOURCE_CONTRACT_ATTR];
  return typeof contract === "string" && fingerprintFromContract(contract) ? contract : null;
};
var getProseParagraphPropertySourceToken = (paragraph) => paragraph.attrs[PROSE_PARAGRAPH_SOURCE_TOKEN_ATTR];
var copyDocumentParagraphPropertySourceContract = (target, source) => {
  const binding = getDocumentParagraphPropertySourceBinding(source);
  if (binding) {
    setDocumentParagraphPropertySourceBinding(target, binding);
  }
};
var paragraphPropertySourceState = (paragraph) => [
  paragraphPropertySourceTokens.get(paragraph),
  paragraphPropertySourceCandidates.get(paragraph),
  paragraphPropertySourceTransferIds.get(paragraph),
  paragraphSourceRecordKinds.get(paragraph),
  captureForParagraph(paragraph),
  indentationProjectionFor(paragraph),
  assignedIndentationProjections.has(paragraph),
  decodedTableCellParagraphSourcePayloads.get(paragraph)
];
var getParagraphPropertySourceToken = (paragraph) => paragraphPropertySourceTokens.get(paragraph);
var inspectParagraphSourceIdentity = (paragraph, document) => {
  const binding = getDocumentParagraphPropertySourceBinding(document);
  if (!binding)
    return { type: "invalid" };
  const capture = captureForParagraph(paragraph);
  if (Object.hasOwn(paragraph, paragraphPropertyCapture) && !capture)
    return { type: "invalid" };
  const token = getParagraphPropertySourceToken(paragraph);
  if (token !== undefined) {
    if (capture && !binding.sourceOwners.has(capture.owner))
      return { type: "invalid" };
    return { type: "durable", token };
  }
  const kind = paragraphSourceRecordKinds.get(paragraph);
  if (kind === "durable" || binding.sourceOwners.has(paragraph))
    return { type: "missing-token" };
  if (!capture)
    return { type: "authored" };
  if (kind === "capture-only" || binding.sourceOwners.has(capture.owner))
    return { type: "capture-only" };
  return { type: "invalid" };
};
var cloneParagraphWithPropertySource = (paragraph, overrides) => {
  const cloned = { ...paragraph, ...overrides };
  copyParagraphPropertySource(cloned, paragraph);
  transferParagraphPropertySnapshot({ source: paragraph, target: cloned });
  return cloned;
};
var cloneParagraphWithoutPropertySource = (paragraph, overrides) => {
  const cloned = { ...paragraph, ...overrides };
  keepHandle(cloned, paragraphPropertyCapture, undefined);
  keepHandle(cloned, paragraphIndentationProjection, undefined);
  return cloned;
};
var withStatedIndentationBaseline = (paragraph) => {
  if (!paragraphStatesItsFormatting(paragraph) || canonicalJson(formattingWithBaselineIndentation(paragraph)) === canonicalJson(paragraph.formatting))
    return paragraph;
  const rebased = cloneParagraphWithPropertySource(paragraph, {});
  assignParagraphIndentationProjection({
    paragraph: rebased,
    authored: paragraph.formatting,
    inherited: {}
  });
  return rebased;
};
var paragraphsIn = (document) => {
  const paragraphs = [];
  visitDocxParagraphs({
    documentBody: document.package.document,
    headers: document.package.headers,
    footers: document.package.footers,
    footnotes: document.package.footnotes,
    endnotes: document.package.endnotes
  }, (paragraph) => paragraphs.push(paragraph));
  return paragraphs;
};
var cloneDocumentWithParagraphPropertySources = (model) => {
  recordDocumentBuilt("copy");
  const document = readModel(model);
  const cloned = structuredClone(document);
  const sources = paragraphsIn(document);
  const targets = paragraphsIn(cloned);
  if (sources.length !== targets.length) {
    panic("The cloned document changed paragraph graph ownership.");
  }
  for (const [index, source] of sources.entries()) {
    const target = targets.at(index);
    if (!target) {
      panic("The cloned document lost a paragraph owner.");
    }
    copyParagraphPropertySource(target, source);
  }
  copyDocumentParagraphPropertySourceContract(cloned, document);
  copyHeaderFooterBaselineHandles(cloned, document);
  copyHeaderFooterPackageBaselines(cloned, document);
  copyNormalizedSourceParts(cloned, document);
  return cloned;
};
var cloneCommentsWithParagraphPropertySources = (comments) => {
  const source = readModel({
    package: { document: { content: [], ...comments && { comments } } }
  }).package.document.comments;
  if (!source)
    return [];
  const cloned = structuredClone(source);
  const holder = (list) => ({
    package: { document: { content: [], comments: list } }
  });
  const sources = paragraphsIn(holder(source));
  const targets = paragraphsIn(holder(cloned));
  if (sources.length !== targets.length) {
    panic("The cloned comments changed paragraph graph ownership.");
  }
  for (const [index, paragraph] of sources.entries()) {
    const target = targets.at(index);
    if (!target) {
      panic("The cloned comments lost a paragraph owner.");
    }
    copyParagraphPropertySource(target, paragraph);
  }
  return cloned;
};
var isParagraphObject = (value) => "type" in value && value.type === "paragraph";
var carryParseFacts = (target, source) => {
  if (isParagraphObject(source) && isParagraphObject(target)) {
    copyParagraphPropertySource(target, source);
  }
};
var paragraphsInTableCells = (cells) => {
  const paragraphs = [];
  for (const cell of cells) {
    visitDocxParagraphs({ documentBody: { content: cell.content } }, (paragraph) => paragraphs.push(paragraph));
  }
  return paragraphs;
};
var isPropertySourceBindingRecord = (value) => typeof value === "object" && value !== null && !Array.isArray(value);
var inspectTableCellParagraphPropertySourceBinding = (paragraph) => {
  if (!Object.hasOwn(paragraph, TABLE_CELL_PARAGRAPH_SOURCE_BINDING_ATTR)) {
    return { status: "absent" };
  }
  const value = Reflect.get(paragraph, TABLE_CELL_PARAGRAPH_SOURCE_BINDING_ATTR);
  if (!isPropertySourceBindingRecord(value)) {
    return { status: "invalid" };
  }
  const keys = Reflect.ownKeys(value);
  if (keys.length === 1 && keys[0] === "type" && Object.hasOwn(value, "type") && value["type"] === "authored") {
    return { binding: { type: "authored" }, status: "authored" };
  }
  if (keys.length === 2 && keys.includes("type") && keys.includes("token") && Object.hasOwn(value, "type") && value["type"] === "source" && Object.hasOwn(value, "token") && typeof value["token"] === "string") {
    return {
      binding: { token: value["token"], type: "source" },
      status: "source"
    };
  }
  return { status: "invalid" };
};
var TABLE_CELL_PARAGRAPH_SOURCE_MAX_DEPTH = 128;
var TABLE_CELL_PARAGRAPH_SOURCE_MAX_VALUES = 1e5;
var ARRAY_INDEX = /^(?:0|[1-9][0-9]*)$/;
var tableCellParagraphSourcePayloadMessages = {
  complexity_limit: "The hidden table-cell payload exceeds its complexity limit.",
  cyclic_or_aliased_graph: "The hidden table-cell payload contains a cyclic or aliased graph.",
  depth_limit: "The hidden table-cell payload exceeds its nesting limit.",
  expected_array: "The hidden table-cell payload field must be an array.",
  expected_block: "The hidden table-cell payload contains a malformed block.",
  expected_cell: "The hidden table-cell payload contains a malformed cell.",
  expected_inline_content: "The hidden table-cell payload contains malformed inline content.",
  expected_paragraph: "The hidden table-cell payload contains a malformed paragraph.",
  expected_record: "The hidden table-cell payload contains a malformed object.",
  expected_row: "The hidden table-cell payload contains a malformed row.",
  invalid_binding: "A hidden table-cell paragraph has an invalid source binding.",
  invalid_block_type: "The hidden table-cell payload contains an unsupported block type.",
  invalid_cell_type: "The hidden table-cell payload contains an invalid cell type.",
  invalid_graph_value: "The hidden table-cell payload contains an invalid graph value.",
  invalid_inline_content_type: "The hidden table-cell payload contains an unsupported inline content type.",
  invalid_paragraph_type: "The hidden table-cell payload contains an invalid paragraph type.",
  invalid_row_type: "The hidden table-cell payload contains an invalid row type.",
  malformed_source_token: "A hidden table-cell paragraph has a malformed source token."
};
var tableCellParagraphSourceValidationErrors = new WeakSet;
var invalidTableCellParagraphSourcePayload = (classification, path) => {
  const error = new ParagraphPropertySourceValidationError({
    code: "invalid_token",
    classification,
    message: tableCellParagraphSourcePayloadMessages[classification],
    path
  });
  tableCellParagraphSourceValidationErrors.add(error);
  throw error;
};
var tableCellBlockTraversalByType = {
  blockSdt: "blockSdt",
  blockCustomXml: "blockSdt",
  bookmarkEnd: "leaf",
  bookmarkStart: "leaf",
  commentRangeEnd: "leaf",
  commentRangeStart: "leaf",
  moveFromRangeEnd: "leaf",
  moveFromRangeStart: "leaf",
  moveToRangeEnd: "leaf",
  moveToRangeStart: "leaf",
  paragraph: "paragraph",
  preservedBlock: "leaf",
  table: "table"
};
var tableCellParagraphContentTraversalByType = {
  inlineWrapper: "content",
  bookmarkEnd: "leaf",
  bookmarkStart: "leaf",
  commentRangeEnd: "leaf",
  commentRangeStart: "leaf",
  commentReference: "leaf",
  complexField: "complexField",
  deletion: "content",
  hyperlink: "children",
  inlineSdt: "content",
  insertion: "content",
  mathEquation: "leaf",
  moveFrom: "content",
  moveFromRangeEnd: "leaf",
  moveFromRangeStart: "leaf",
  moveTo: "content",
  moveToRangeEnd: "leaf",
  moveToRangeStart: "leaf",
  preservedInline: "leaf",
  run: "run",
  simpleField: "content"
};
var tableCellRunContentTraversalByType = {
  break: "leaf",
  drawing: "leaf",
  endnoteRef: "leaf",
  fieldChar: "leaf",
  footnoteRef: "leaf",
  instrText: "leaf",
  noBreakHyphen: "leaf",
  noteMarker: "leaf",
  preservedXml: "leaf",
  renderedPageBreak: "leaf",
  shape: "shape",
  softHyphen: "leaf",
  symbol: "leaf",
  tab: "leaf",
  text: "leaf"
};
var isTableCellBlockContentType = (value) => typeof value === "string" && Object.hasOwn(tableCellBlockTraversalByType, value);
var isTableCellParagraphContentType = (value) => typeof value === "string" && Object.hasOwn(tableCellParagraphContentTraversalByType, value);
var isTableCellRunContentType = (value) => typeof value === "string" && Object.hasOwn(tableCellRunContentTraversalByType, value);
var inspectTableCellParagraphSourceGraph = (value, path, depth, context) => {
  if (depth > TABLE_CELL_PARAGRAPH_SOURCE_MAX_DEPTH) {
    invalidTableCellParagraphSourcePayload("depth_limit", path);
  }
  context.values += 1;
  if (context.values > TABLE_CELL_PARAGRAPH_SOURCE_MAX_VALUES) {
    invalidTableCellParagraphSourcePayload("complexity_limit", path);
  }
  if (value === null || value === undefined || typeof value === "boolean" || typeof value === "number" || typeof value === "string") {
    return;
  }
  if (typeof value !== "object") {
    return invalidTableCellParagraphSourcePayload("invalid_graph_value", path);
  }
  if (context.seen.has(value)) {
    return invalidTableCellParagraphSourcePayload("cyclic_or_aliased_graph", path);
  }
  context.seen.add(value);
  context.objects.push(value);
  const prototype = Object.getPrototypeOf(value);
  if (!Array.isArray(value) && prototype !== Object.prototype && prototype !== null) {
    return invalidTableCellParagraphSourcePayload("invalid_graph_value", path);
  }
  for (const key of Reflect.ownKeys(value)) {
    if (Array.isArray(value) && key === "length") {
      if (value.length > TABLE_CELL_PARAGRAPH_SOURCE_MAX_VALUES) {
        invalidTableCellParagraphSourcePayload("complexity_limit", path);
      }
      continue;
    }
    let childPath = `${path}.*`;
    if (Array.isArray(value)) {
      if (typeof key !== "string" || !ARRAY_INDEX.test(key)) {
        return invalidTableCellParagraphSourcePayload("invalid_graph_value", `${path}[*]`);
      }
      childPath = `${path}[${key}]`;
    }
    if (typeof key !== "string") {
      return invalidTableCellParagraphSourcePayload("invalid_graph_value", childPath);
    }
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (descriptor === undefined || !descriptor.enumerable || !("value" in descriptor)) {
      return invalidTableCellParagraphSourcePayload("invalid_graph_value", childPath);
    }
    inspectTableCellParagraphSourceGraph(descriptor.value, childPath, depth + 1, context);
  }
};
var tableCellParagraphSourceArray = (value, path) => {
  if (!Array.isArray(value)) {
    return invalidTableCellParagraphSourcePayload("expected_array", path);
  }
  return value;
};
var tableCellParagraphSourceRecord = (value, path, classification) => {
  if (!isPropertySourceBindingRecord(value)) {
    return invalidTableCellParagraphSourcePayload(classification, path);
  }
  return value;
};
var isDecodedTableCellParagraph = (value) => isPropertySourceBindingRecord(value) && value["type"] === "paragraph" && Array.isArray(value["content"]);
var isDecodedTableCell = (value) => isPropertySourceBindingRecord(value) && value["type"] === "tableCell" && Array.isArray(value["content"]);
var visitDecodedTableCellRunContent = (value, path, context) => {
  const content = tableCellParagraphSourceRecord(value, path, "expected_inline_content");
  const contentType = content["type"];
  if (!isTableCellRunContentType(contentType)) {
    return invalidTableCellParagraphSourcePayload("invalid_inline_content_type", path);
  }
  const traversal = tableCellRunContentTraversalByType[contentType];
  switch (traversal) {
    case "shape": {
      const shapePath = `${path}.shape`;
      const shape = tableCellParagraphSourceRecord(content["shape"], shapePath, "expected_record");
      const rawTextBody = shape["textBody"];
      if (rawTextBody === undefined || rawTextBody === null) {
        return;
      }
      const textBodyPath = `${shapePath}.textBody`;
      const textBody = tableCellParagraphSourceRecord(rawTextBody, textBodyPath, "expected_record");
      const blocks = tableCellParagraphSourceArray(textBody["content"], `${textBodyPath}.content`);
      for (const [index, block] of blocks.entries()) {
        visitDecodedTableCellBlock(block, `${textBodyPath}.content[${index}]`, context);
      }
      return;
    }
    case "leaf":
      return;
    default: {
      const exhaustiveTraversal = traversal;
      return exhaustiveTraversal;
    }
  }
};
var visitDecodedTableCellRun = (run, path, context) => {
  const content = tableCellParagraphSourceArray(run["content"], `${path}.content`);
  for (const [index, item] of content.entries()) {
    visitDecodedTableCellRunContent(item, `${path}.content[${index}]`, context);
  }
};
var visitDecodedTableCellInlineContent = (value, path, context) => {
  const content = tableCellParagraphSourceRecord(value, path, "expected_inline_content");
  const contentType = content["type"];
  if (!isTableCellParagraphContentType(contentType)) {
    return invalidTableCellParagraphSourcePayload("invalid_inline_content_type", path);
  }
  const traversal = tableCellParagraphContentTraversalByType[contentType];
  switch (traversal) {
    case "run":
      visitDecodedTableCellRun(content, path, context);
      return;
    case "children": {
      const children = tableCellParagraphSourceArray(content["children"], `${path}.children`);
      for (const [index, child] of children.entries()) {
        visitDecodedTableCellInlineContent(child, `${path}.children[${index}]`, context);
      }
      return;
    }
    case "content": {
      const children = tableCellParagraphSourceArray(content["content"], `${path}.content`);
      for (const [index, child] of children.entries()) {
        visitDecodedTableCellInlineContent(child, `${path}.content[${index}]`, context);
      }
      return;
    }
    case "complexField": {
      for (const field of ["fieldCode", "fieldResult"]) {
        const runs = tableCellParagraphSourceArray(content[field], `${path}.${field}`);
        for (const [index, runValue] of runs.entries()) {
          const runPath = `${path}.${field}[${index}]`;
          const run = tableCellParagraphSourceRecord(runValue, runPath, "expected_inline_content");
          if (run["type"] !== "run") {
            return invalidTableCellParagraphSourcePayload("invalid_inline_content_type", runPath);
          }
          visitDecodedTableCellRun(run, runPath, context);
        }
      }
      return;
    }
    case "leaf":
      return;
    default: {
      const exhaustiveTraversal = traversal;
      return exhaustiveTraversal;
    }
  }
};
var visitDecodedTableCellParagraph = (paragraph, path, context) => {
  if (paragraph["type"] !== "paragraph") {
    return invalidTableCellParagraphSourcePayload("invalid_paragraph_type", path);
  }
  if (!isDecodedTableCellParagraph(paragraph)) {
    return invalidTableCellParagraphSourcePayload("expected_paragraph", path);
  }
  const inspection = inspectTableCellParagraphPropertySourceBinding(paragraph);
  switch (inspection.status) {
    case "authored":
    case "source":
      if (inspection.status === "source" && !isParagraphPropertySourceToken(inspection.binding.token)) {
        invalidTableCellParagraphSourcePayload("malformed_source_token", `${path}.${TABLE_CELL_PARAGRAPH_SOURCE_BINDING_ATTR}.token`);
      }
      context.paragraphs.push({
        binding: inspection.binding,
        paragraph,
        path
      });
      break;
    case "absent":
    case "invalid":
      return invalidTableCellParagraphSourcePayload("invalid_binding", `${path}.${TABLE_CELL_PARAGRAPH_SOURCE_BINDING_ATTR}`);
    default: {
      const exhaustiveInspection = inspection;
      return exhaustiveInspection;
    }
  }
  const content = tableCellParagraphSourceArray(paragraph.content, `${path}.content`);
  for (const [index, item] of content.entries()) {
    visitDecodedTableCellInlineContent(item, `${path}.content[${index}]`, context);
  }
};
var visitDecodedTableCell = (value, path, context) => {
  const cell = tableCellParagraphSourceRecord(value, path, "expected_cell");
  if (cell["type"] !== "tableCell") {
    return invalidTableCellParagraphSourcePayload("invalid_cell_type", path);
  }
  const content = tableCellParagraphSourceArray(cell["content"], `${path}.content`);
  for (const [index, block] of content.entries()) {
    visitDecodedTableCellBlock(block, `${path}.content[${index}]`, context);
  }
  if (!isDecodedTableCell(cell)) {
    return invalidTableCellParagraphSourcePayload("expected_cell", path);
  }
  return cell;
};
var visitDecodedTableCellRow = (value, path, context) => {
  const row = tableCellParagraphSourceRecord(value, path, "expected_row");
  if (row["type"] !== "tableRow") {
    return invalidTableCellParagraphSourcePayload("invalid_row_type", path);
  }
  const cells = tableCellParagraphSourceArray(row["cells"], `${path}.cells`);
  for (const [index, cell] of cells.entries()) {
    visitDecodedTableCell(cell, `${path}.cells[${index}]`, context);
  }
};
function visitDecodedTableCellBlock(value, path, context) {
  const block = tableCellParagraphSourceRecord(value, path, "expected_block");
  const blockType = block["type"];
  if (!isTableCellBlockContentType(blockType)) {
    return invalidTableCellParagraphSourcePayload("invalid_block_type", path);
  }
  const traversal = tableCellBlockTraversalByType[blockType];
  switch (traversal) {
    case "paragraph":
      visitDecodedTableCellParagraph(block, path, context);
      return;
    case "table": {
      const rows = tableCellParagraphSourceArray(block["rows"], `${path}.rows`);
      for (const [index, row] of rows.entries()) {
        visitDecodedTableCellRow(row, `${path}.rows[${index}]`, context);
      }
      return;
    }
    case "blockSdt": {
      const content = tableCellParagraphSourceArray(block["content"], `${path}.content`);
      for (const [index, child] of content.entries()) {
        visitDecodedTableCellBlock(child, `${path}.content[${index}]`, context);
      }
      return;
    }
    case "leaf":
      visitDecodedTableCellLeafBlock(block, blockType, path);
      return;
    default: {
      const exhaustiveTraversal = traversal;
      return exhaustiveTraversal;
    }
  }
}
var TABLE_CELL_LEAF_BLOCK_FIELDS = {
  bookmarkStart: { id: "number", name: "string" },
  bookmarkEnd: { id: "number" },
  commentRangeStart: { id: "number" },
  commentRangeEnd: { id: "number" },
  moveFromRangeStart: { id: "number", name: "string", author: "string" },
  moveFromRangeEnd: { id: "number" },
  moveToRangeStart: { id: "number", name: "string", author: "string" },
  moveToRangeEnd: { id: "number" },
  preservedBlock: { xml: "string" }
};
var isTableCellLeafBlockType = (type) => Object.hasOwn(TABLE_CELL_LEAF_BLOCK_FIELDS, type);
function visitDecodedTableCellLeafBlock(block, blockType, path) {
  if (!isTableCellLeafBlockType(blockType))
    return invalidTableCellParagraphSourcePayload("invalid_block_type", path);
  for (const [field, kind] of Object.entries(TABLE_CELL_LEAF_BLOCK_FIELDS[blockType])) {
    if (typeof block[field] !== kind)
      return invalidTableCellParagraphSourcePayload("expected_block", path);
  }
}
var decodedTableCellParagraphSourcePayloadBrand = /* @__PURE__ */ Symbol("decodedTableCellParagraphSourcePayload");
var decodedTableCellParagraphSourcePayloadStates = new WeakMap;
var decodedTableCellParagraphSourcePayloads = new KeptFacts;
var decodedTableCellParagraphSourcePayloadState = (payload) => {
  const state = decodedTableCellParagraphSourcePayloadStates.get(payload);
  if (!state) {
    panic("A collapsed-cell paragraph source payload bypassed its decoder.");
  }
  return state;
};
var decodeTableCellParagraphSourcePayloadUnchecked = (value) => {
  const graphContext = {
    objects: [],
    seen: new WeakSet,
    values: 0
  };
  inspectTableCellParagraphSourceGraph(value, "continuationCells", 0, graphContext);
  const context = {
    paragraphs: []
  };
  const rawCells = tableCellParagraphSourceArray(value, "continuationCells");
  const cells = [];
  for (const [index, rawCell] of rawCells.entries()) {
    cells.push(visitDecodedTableCell(rawCell, `continuationCells[${index}]`, context));
  }
  let object = graphContext.objects.pop();
  while (object) {
    Object.freeze(object);
    object = graphContext.objects.pop();
  }
  const payload = Object.freeze({
    [decodedTableCellParagraphSourcePayloadBrand]: true,
    cells: Object.freeze(cells)
  });
  decodedTableCellParagraphSourcePayloadStates.set(payload, Object.freeze({
    paragraphs: Object.freeze(context.paragraphs.map((entry) => Object.freeze(entry)))
  }));
  decodedTableCellParagraphSourcePayloads.set(payload.cells, payload);
  return payload;
};
var decodeTableCellParagraphSourcePayload = (value) => {
  if (typeof value === "object" && value !== null) {
    const decoded = decodedTableCellParagraphSourcePayloads.get(value);
    if (decoded) {
      return decoded;
    }
  }
  try {
    const decoded = decodeTableCellParagraphSourcePayloadUnchecked(value);
    if (typeof value === "object" && value !== null) {
      decodedTableCellParagraphSourcePayloads.set(value, decoded);
    }
    return decoded;
  } catch (error) {
    if (error instanceof ParagraphPropertySourceValidationError && tableCellParagraphSourceValidationErrors.has(error)) {
      throw error;
    }
    return invalidTableCellParagraphSourcePayload("invalid_graph_value", "continuationCells");
  }
};
var setTableCellParagraphPropertySourceBinding = (paragraph, binding) => {
  if (!Reflect.set(paragraph, TABLE_CELL_PARAGRAPH_SOURCE_BINDING_ATTR, Object.freeze(binding))) {
    panic("Cannot attach paragraph-property transport identity to a table cell.");
  }
};
var tableCellParagraphPropertySourceBindingForTransport = (paragraph, inspection) => {
  const directToken = paragraphPropertySourceTokens.get(paragraph);
  if (directToken !== undefined) {
    if (!isParagraphPropertySourceToken(directToken)) {
      panic("Cannot transport a malformed private paragraph-property source token.");
    }
    switch (inspection.status) {
      case "absent":
        return { token: directToken, type: "source" };
      case "authored":
        panic("A hidden paragraph-property source binding conflicts with its private owner.");
      case "source":
        if (inspection.binding.token !== directToken) {
          panic("A hidden paragraph-property source binding conflicts with its private owner.");
        }
        return inspection.binding;
      case "invalid":
        panic("Cannot transport a malformed hidden paragraph-property source binding.");
      default: {
        const exhaustiveInspection = inspection;
        return exhaustiveInspection;
      }
    }
  }
  switch (inspection.status) {
    case "absent":
      return { type: "authored" };
    case "authored":
      return inspection.binding;
    case "source":
      if (!isParagraphPropertySourceToken(inspection.binding.token)) {
        panic("Cannot transport a malformed hidden paragraph-property source token.");
      }
      return inspection.binding;
    case "invalid":
      panic("Cannot transport a malformed hidden paragraph-property source binding.");
    default: {
      const exhaustiveInspection = inspection;
      return exhaustiveInspection;
    }
  }
};
var transportTableCellsWithParagraphPropertySources = (cells) => {
  const cloned = cells.map((cell) => structuredClone(cell));
  const sources = paragraphsInTableCells(cells);
  const targets = paragraphsInTableCells(cloned);
  if (sources.length !== targets.length) {
    panic("The cloned table cells changed paragraph graph ownership.");
  }
  for (const [index, source] of sources.entries()) {
    const target = targets.at(index);
    if (!target) {
      panic("The cloned table cells lost a paragraph owner.");
    }
    copyParagraphCaptureForTransport(target, source);
    const inspection = inspectTableCellParagraphPropertySourceBinding(source);
    setTableCellParagraphPropertySourceBinding(target, tableCellParagraphPropertySourceBindingForTransport(source, inspection));
  }
  return cloned;
};
var restoreTableCellsWithParagraphPropertySources = (payload) => {
  const sourceEntries = decodedTableCellParagraphSourcePayloadState(payload).paragraphs;
  const cloned = structuredClone([...payload.cells]);
  const targets = paragraphsInTableCells(cloned);
  if (sourceEntries.length !== targets.length) {
    panic("The cloned table cells changed paragraph graph ownership.");
  }
  for (const [index, sourceEntry] of sourceEntries.entries()) {
    const target = targets.at(index);
    if (!target) {
      panic("The cloned table cells lost a paragraph owner.");
    }
    const { paragraph: source } = sourceEntry;
    copyParagraphPropertyCapture(target, source);
    if (!Reflect.deleteProperty(target, TABLE_CELL_PARAGRAPH_SOURCE_BINDING_ATTR)) {
      panic("Cannot detach paragraph-property transport identity from a table cell.");
    }
    switch (sourceEntry.binding.type) {
      case "authored":
        paragraphSourceRecordKinds.set(target, "capture-only");
        break;
      case "source":
        paragraphSourceRecordKinds.set(target, "durable");
        paragraphPropertySourceTokens.set(target, sourceEntry.binding.token);
        break;
      default: {
        const exhaustiveBinding = sourceEntry.binding;
        return exhaustiveBinding;
      }
    }
  }
  return cloned;
};
var visitTableCellParagraphPropertySourceBindings = (payload, visit) => {
  for (const { binding, path } of decodedTableCellParagraphSourcePayloadState(payload).paragraphs) {
    visit(binding, path);
  }
};
var cloneTableCellsWithParagraphPropertyCaptures = (payload) => {
  const sourceEntries = decodedTableCellParagraphSourcePayloadState(payload).paragraphs;
  const cloned = structuredClone([...payload.cells]);
  const targets = paragraphsInTableCells(cloned);
  if (sourceEntries.length !== targets.length) {
    panic("The cloned table cells changed paragraph graph ownership.");
  }
  for (const [index, sourceEntry] of sourceEntries.entries()) {
    const target = targets.at(index);
    if (!target) {
      panic("The cloned table cells lost a paragraph owner.");
    }
    copyParagraphCaptureForTransport(target, sourceEntry.paragraph);
    setTableCellParagraphPropertySourceBinding(target, { type: "authored" });
  }
  return cloned;
};
var linkProseParagraphPropertySource = (proseParagraph, sourceParagraph) => {
  const capture = captureForParagraph(sourceParagraph);
  if (capture)
    proseParagraphSourceOwners.set(proseParagraph, capture.owner);
};
var createProseParagraphWithPropertySource = (nodeType, sourceParagraph, options = {}) => {
  if (!nodeType || nodeType.name !== "paragraph") {
    panic("Paragraph-property provenance can only seed a paragraph node");
  }
  const paragraph = nodeType.create({
    ...options.attrs,
    [PROSE_PARAGRAPH_SOURCE_TOKEN_ATTR]: paragraphPropertySourceTokens.get(sourceParagraph) ?? null
  }, options.content, options.marks);
  linkProseParagraphPropertySource(paragraph, sourceParagraph);
  linkProsePositionalParagraphId(paragraph, sourceParagraph);
  return paragraph;
};
var paragraphPropertySourceTransfersKey = "stll.folio.meta.paragraphPropertySourceTransfers";
var joinProseParagraphsWithRightPropertySource = ({
  attrs,
  pos,
  transaction
}) => {
  const $pos = transaction.doc.resolve(pos);
  const left = $pos.nodeBefore;
  const right = $pos.nodeAfter;
  if (!left || !right || left.type.name !== "paragraph" || right.type.name !== "paragraph") {
    panic("Paragraph-property ownership can only join adjacent paragraphs");
  }
  const leftToken = getProseParagraphPropertySourceToken(left);
  const rightToken = getProseParagraphPropertySourceToken(right);
  const leftPos = pos - left.nodeSize;
  transaction.join(pos);
  const joined = transaction.doc.nodeAt(leftPos);
  if (!joined || joined.type.name !== "paragraph") {
    panic("Joining paragraphs did not produce a paragraph");
  }
  transaction.setNodeMarkup(leftPos, undefined, { ...attrs, [PROSE_PARAGRAPH_SOURCE_TOKEN_ATTR]: rightToken ?? null }, joined.marks);
  const transfers = transaction.getMeta(paragraphPropertySourceTransfersKey) ?? [];
  transaction.setMeta(paragraphPropertySourceTransfersKey, [
    ...transfers,
    {
      displacedToken: typeof leftToken === "string" ? leftToken : null,
      selectedToken: typeof rightToken === "string" ? rightToken : null
    }
  ]);
  return transaction;
};
var markParagraphPropertySourceTransfers = (transaction, transfers) => {
  if (transfers.length === 0)
    return;
  transaction.setMeta(paragraphPropertySourceTransfersKey, [
    ...transaction.getMeta(paragraphPropertySourceTransfersKey) ?? [],
    ...transfers
  ]);
};
var getExplicitParagraphPropertySourceTransfers = (transaction) => transaction.getMeta(paragraphPropertySourceTransfersKey) ?? [];
var copyProseParagraphPropertySource = (target, source) => {
  if (target.type.name !== "paragraph" || source.type.name !== "paragraph") {
    return;
  }
  copyProsePositionalParagraphId(target, source);
  const sourceOwner = proseParagraphSourceOwners.get(source);
  if (sourceOwner) {
    proseParagraphSourceOwners.set(target, sourceOwner);
  }
};
var recreateProseNodeWithParagraphPropertySource = (source, options = {}) => {
  const target = source.type.create(options.attrs ?? source.attrs, options.content === undefined ? source.content : options.content, options.marks ?? source.marks);
  copyProseParagraphPropertySource(target, source);
  return target;
};
var recreateProseNodeWithDetachedParagraphPropertySource = (source, options = {}) => {
  const attrs = options.attrs ?? source.attrs;
  return recreateProseNodeWithParagraphPropertySource(source, {
    ...options,
    attrs: source.type.name === "paragraph" ? { ...attrs, [PROSE_PARAGRAPH_SOURCE_TOKEN_ATTR]: null } : attrs
  });
};
var proseParagraphAttrsWithoutPropertySource = (attrs) => {
  const { [PROSE_PARAGRAPH_SOURCE_TOKEN_ATTR]: _token, ...rest } = attrs;
  return rest;
};
var setProseParagraphMarkupWithPropertySource = ({
  attrs,
  ownership,
  pos,
  transaction
}) => {
  const source = transaction.doc.nodeAt(pos);
  if (source) {
    for (const [name, value] of Object.entries(attrs)) {
      if (source.attrs[name] !== value) {
        transaction.setNodeAttribute(pos, name, value);
      }
    }
  } else {
    transaction.setNodeMarkup(pos, undefined, attrs);
  }
  const target = transaction.doc.nodeAt(pos);
  if (!source || !target) {
    return;
  }
  if (ownership === "preserve") {
    copyProseParagraphPropertySource(target, source);
    return;
  }
  const paraId = target.attrs["paraId"];
  if (typeof paraId === "string") {
    transferProseParagraphPropertySource(target, source, paraId);
  }
};
var transferProseParagraphPropertySource = (target, source, paraId) => {
  const sourceOwner = proseParagraphSourceOwners.get(source);
  if (!sourceOwner) {
    return;
  }
  proseParagraphSourceOwners.set(target, sourceOwner);
  paragraphPropertySourceTransferIds.set(sourceOwner, paraId);
};
var linkParagraphPropertySourceCandidate = (target, source) => {
  const token = source.attrs[PROSE_PARAGRAPH_SOURCE_TOKEN_ATTR];
  if (typeof token === "string") {
    paragraphPropertySourceTokens.set(target, token);
    paragraphSourceRecordKinds.set(target, "durable");
  } else {
    paragraphSourceRecordKinds.set(target, "capture-only");
  }
  const sourceOwner = proseParagraphSourceOwners.get(source);
  if (sourceOwner) {
    paragraphPropertySourceCandidates.set(target, sourceOwner);
  }
};
var getParagraphPropertySourceCandidate = (paragraph) => paragraphPropertySourceCandidates.get(paragraph);
var getParagraphPropertySourceTransferId = (paragraph) => paragraphPropertySourceTransferIds.get(paragraph);
export {
  PARAGRAPH_PROPERTY_SOURCE_VALIDATION_CODES,
  PARAGRAPH_SOURCE_JOIN_RULES,
  PROSE_PARAGRAPH_SOURCE_CONTRACT_ATTR,
  PROSE_PARAGRAPH_SOURCE_TOKEN_ATTR,
  ParagraphPropertySourceValidationError,
  TABLE_CELL_PARAGRAPH_SOURCE_BINDING_ATTR,
  TABLE_CELL_PARAGRAPH_SOURCE_PAYLOAD_ERROR_CLASSIFICATIONS,
  assignDocumentParagraphPropertySourceContract,
  assignParagraphIndentationProjection,
  assignParagraphPropertySource,
  carryParagraphPropertySource,
  carryParseFacts,
  cloneCommentsWithParagraphPropertySources,
  cloneDocumentWithParagraphPropertySources,
  cloneParagraphWithPropertySource,
  cloneParagraphWithoutPropertySource,
  cloneTableCellsWithParagraphPropertyCaptures,
  copyDocumentParagraphPropertySourceContract,
  copyDocumentParagraphPropertySources,
  copyParagraphIndentationProjection,
  copyParagraphPropertyCapture,
  copyParagraphPropertySource,
  createProseParagraphWithPropertySource,
  decodeTableCellParagraphSourcePayload,
  deriveParagraphPropertySource,
  getDocumentParagraphPropertySourceContract,
  getExplicitParagraphPropertySourceTransfers,
  getParagraphPropertySource,
  getParagraphPropertySourceCandidate,
  getParagraphPropertySourceToken,
  getParagraphPropertySourceTransferId,
  getProseDocumentParagraphPropertySourceContract,
  getProseParagraphPropertySourceToken,
  inspectParagraphSourceIdentity,
  isParagraphPropertySourceToken,
  joinProseParagraphsWithRightPropertySource,
  linkParagraphPropertySourceCandidate,
  linkProseParagraphPropertySource,
  markParagraphPropertySourceTransfers,
  paragraphFormattingWithAuthoredIndentation,
  paragraphPropertySourceBelongsToDocument,
  paragraphPropertySourceMatchesAuthoredIndentation,
  paragraphPropertySourceMatchesEmission,
  paragraphPropertySourceState,
  paragraphPropertySourceTokenMatchesContract,
  proseParagraphAttrsWithoutPropertySource,
  recreateProseNodeWithDetachedParagraphPropertySource,
  recreateProseNodeWithParagraphPropertySource,
  restoreParagraphIndentationProjection,
  restoreTableCellsWithParagraphPropertySources,
  sameParagraphIndentationProjection,
  sealParagraphFacts,
  setProseParagraphMarkupWithPropertySource,
  transferProseParagraphPropertySource,
  transportTableCellsWithParagraphPropertySources,
  visitDocumentStoryParagraphs,
  visitTableCellParagraphPropertySourceBindings,
  withStatedIndentationBaseline
};
