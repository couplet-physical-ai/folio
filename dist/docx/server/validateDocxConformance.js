// src/docx/server/validateDocxConformance.ts
import { DOCX_CONFORMANCE_CLASSES } from "@stll/docx-core/model";
import { XmlResourceLimitError } from "@stll/docx-core/xml/limits";
import { decodePartText } from "@stll/docx-core/zip";
import { detectDocxConformanceClass } from "../conformance.js";
import {
  COMPOUND_FILE_CONTENTS,
  compoundFileContents
} from "../encryption/compoundFile.js";
import {
  detectDocxContainerType,
  DOCX_CONTAINER_TYPES
} from "../encryption/containerFormat.js";
import {
  DocxModelValidationError,
  validateFolioDocumentModel
} from "../modelValidation.js";
import { DocxParseError, parseDocx } from "../parser.js";
import {
  findChildByLocalName,
  getAttributeAnyPrefix,
  getLocalName,
  getNamespacePrefix,
  parseXmlDocument
} from "../xmlParser.js";
import { getDocxXmlSafetyIssue } from "../xmlSafety.js";
import { DocxArchiveError, loadDocxArchive } from "./boundedArchive.js";
var FOLIO_DOCX_CONFORMANCE_REPORT_VERSION = 1;
var FOLIO_DOCX_CONFORMANCE_PROFILE = "folio-supported-v1";
var FOLIO_DOCX_CONFORMANCE_CHECKS = Object.freeze([
  "archive-safety",
  "required-parts",
  "xml-well-formedness",
  "package-roots",
  "conformance-class",
  "canonical-model"
]);
var FOLIO_DOCX_CONFORMANCE_ISSUE_CODES = Object.freeze([
  "archive-load-failed",
  "archive-invalid-options",
  "archive-input-too-large",
  "archive-too-many-entries",
  "archive-entry-too-large",
  "archive-total-too-large",
  "archive-compression-ratio-exceeded",
  "required-part-missing",
  "xml-doctype-forbidden",
  "xml-not-well-formed",
  "xml-read-failed",
  "required-xml-unreadable",
  "package-root-invalid",
  "conformance-class-unknown",
  "model-invalid",
  "model-warning",
  "parser-recovery",
  "parser-unsupported",
  "parser-failed",
  "encrypted-container",
  "legacy-container",
  "container-not-zip"
]);
var REQUIRED_PARTS = Object.freeze([
  "[Content_Types].xml",
  "_rels/.rels",
  "word/document.xml"
]);
var XML_PART_PATTERN = /(?:\.xml|\.rels)$/u;
var DOCUMENT_CONTENT_TYPE = "application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml";
var CONTENT_TYPES_NAMESPACE = "http://schemas.openxmlformats.org/package/2006/content-types";
var RELATIONSHIPS_NAMESPACE = "http://schemas.openxmlformats.org/package/2006/relationships";
var UNVERIFIED_STANDARDS_DIMENSIONS = Object.freeze([
  "complete-schema-constraints",
  "markup-compatibility-processing",
  "consumer-specific-rendering"
]);
var createMutableReport = () => ({
  conformanceClass: DOCX_CONFORMANCE_CLASSES.UNKNOWN,
  checks: new Map(FOLIO_DOCX_CONFORMANCE_CHECKS.map((id) => [id, "not-run"])),
  issues: []
});
var addIssue = (report, issue) => {
  report.issues.push(issue);
};
var finishReport = (report) => {
  const checks = FOLIO_DOCX_CONFORMANCE_CHECKS.map((id) => ({
    id,
    status: report.checks.get(id) ?? "not-run"
  }));
  const hasFailedCheck = checks.some(({ status }) => status === "failed");
  const hasIndeterminateCheck = checks.some(({ status }) => status === "indeterminate");
  let status = "conformant";
  if (hasFailedCheck) {
    status = "invalid";
  } else if (hasIndeterminateCheck || checks.some(({ status: checkStatus }) => checkStatus === "not-run")) {
    status = "indeterminate";
  }
  return {
    version: FOLIO_DOCX_CONFORMANCE_REPORT_VERSION,
    profile: FOLIO_DOCX_CONFORMANCE_PROFILE,
    status,
    conformanceClass: report.conformanceClass,
    checks,
    issues: report.issues,
    unverifiedStandardsDimensions: UNVERIFIED_STANDARDS_DIMENSIONS
  };
};
var validateRequiredParts = (archive, report) => {
  const entries = new Set(archive.entries);
  const missingParts = REQUIRED_PARTS.filter((path) => !entries.has(path));
  if (missingParts.length === 0) {
    report.checks.set("required-parts", "passed");
    return true;
  }
  report.checks.set("required-parts", "failed");
  for (const part of missingParts) {
    addIssue(report, {
      check: "required-parts",
      code: "required-part-missing",
      message: "A required package part is missing.",
      severity: "error",
      part
    });
  }
  return false;
};
var XML_SAFETY_ISSUE = {
  "doctype-forbidden": {
    code: "xml-doctype-forbidden",
    message: "XML package parts must not declare a document type."
  },
  "entity-forbidden": {
    code: "xml-not-well-formed",
    message: "An XML package part contains an invalid entity reference."
  },
  "not-well-formed": {
    code: "xml-not-well-formed",
    message: "An XML package part is not well formed."
  }
};
var readPartForInspection = async (archive, part) => {
  try {
    return await archive.readEntryString(part);
  } catch (error) {
    if (!(error instanceof XmlResourceLimitError) || error.limit !== "syntax") {
      throw error;
    }
    const bytes = await archive.readEntryUint8(part);
    return bytes === null ? null : decodePartText(bytes, { byteOrderMark: "drop" });
  }
};
var validateXmlParts = async (archive, report) => {
  const xmlByPath = new Map;
  let hasInvalidXml = false;
  for (const part of archive.entries.filter((path) => XML_PART_PATTERN.test(path)).toSorted()) {
    const xml = await readPartForInspection(archive, part);
    if (xml === null) {
      continue;
    }
    xmlByPath.set(part, xml);
    const safetyIssue = getDocxXmlSafetyIssue(xml);
    if (safetyIssue !== null) {
      hasInvalidXml = true;
      const issue = XML_SAFETY_ISSUE[safetyIssue];
      addIssue(report, {
        check: "xml-well-formedness",
        ...issue,
        severity: "error",
        part
      });
      continue;
    }
  }
  if (hasInvalidXml) {
    report.checks.set("xml-well-formedness", "failed");
    return null;
  }
  report.checks.set("xml-well-formedness", "passed");
  const contentTypesXml = xmlByPath.get("[Content_Types].xml");
  const packageRelationshipsXml = xmlByPath.get("_rels/.rels");
  const documentXml = xmlByPath.get("word/document.xml");
  if (contentTypesXml === undefined || packageRelationshipsXml === undefined || documentXml === undefined) {
    report.checks.set("xml-well-formedness", "indeterminate");
    addIssue(report, {
      check: "xml-well-formedness",
      code: "required-xml-unreadable",
      message: "A required XML package part could not be read.",
      severity: "error"
    });
    return null;
  }
  return { contentTypesXml, packageRelationshipsXml, documentXml };
};
var hasRootNamespace = ({
  name,
  attributes,
  expected
}) => {
  const prefix = getNamespacePrefix(name);
  const attribute = prefix === null ? "xmlns" : `xmlns:${prefix}`;
  return attributes?.[attribute] === expected;
};
var hasDocumentContentType = (contentTypesXml) => {
  const root = parseXmlDocument(contentTypesXml);
  if (root === null || getLocalName(root.name ?? "") !== "Types" || !hasRootNamespace({
    name: root.name ?? "",
    attributes: root.attributes,
    expected: CONTENT_TYPES_NAMESPACE
  })) {
    return false;
  }
  return root.elements?.some((element) => element.type === "element" && getLocalName(element.name ?? "") === "Override" && getAttributeAnyPrefix(element, "PartName") === "/word/document.xml" && getAttributeAnyPrefix(element, "ContentType") === DOCUMENT_CONTENT_TYPE) ?? false;
};
var hasMainDocumentRelationship = (packageRelationshipsXml) => {
  const root = parseXmlDocument(packageRelationshipsXml);
  if (root === null || getLocalName(root.name ?? "") !== "Relationships" || !hasRootNamespace({
    name: root.name ?? "",
    attributes: root.attributes,
    expected: RELATIONSHIPS_NAMESPACE
  })) {
    return false;
  }
  return root.elements?.some((element) => {
    if (element.type !== "element" || getLocalName(element.name ?? "") !== "Relationship") {
      return false;
    }
    const type = getAttributeAnyPrefix(element, "Type");
    const target = getAttributeAnyPrefix(element, "Target")?.replace(/^\.?\//u, "");
    return type?.endsWith("/officeDocument") === true && target === "word/document.xml" && getAttributeAnyPrefix(element, "TargetMode") !== "External";
  }) ?? false;
};
var hasDocumentRoot = (documentXml) => {
  const root = parseXmlDocument(documentXml);
  return root !== null && getLocalName(root.name ?? "") === "document" && findChildByLocalName(root, "body") !== null;
};
var validatePackageRoots = (xml, report) => {
  const invalidParts = [];
  if (!hasDocumentContentType(xml.contentTypesXml)) {
    invalidParts.push("[Content_Types].xml");
  }
  if (!hasMainDocumentRelationship(xml.packageRelationshipsXml)) {
    invalidParts.push("_rels/.rels");
  }
  if (!hasDocumentRoot(xml.documentXml)) {
    invalidParts.push("word/document.xml");
  }
  if (invalidParts.length === 0) {
    report.checks.set("package-roots", "passed");
    return true;
  }
  report.checks.set("package-roots", "failed");
  for (const part of invalidParts) {
    addIssue(report, {
      check: "package-roots",
      code: "package-root-invalid",
      message: "A required package part does not declare the expected root or main document binding.",
      severity: "error",
      part
    });
  }
  return false;
};
var validateConformanceClass = (documentXml, report) => {
  report.conformanceClass = detectDocxConformanceClass(documentXml);
  if (report.conformanceClass !== DOCX_CONFORMANCE_CLASSES.UNKNOWN) {
    report.checks.set("conformance-class", "passed");
    return;
  }
  report.checks.set("conformance-class", "indeterminate");
  addIssue(report, {
    check: "conformance-class",
    code: "conformance-class-unknown",
    message: "The main document namespace does not identify a supported conformance class.",
    severity: "warning",
    part: "word/document.xml"
  });
};
var findModelValidationError = (error) => {
  let current = error;
  while (current instanceof Error) {
    if (current instanceof DocxModelValidationError) {
      return current;
    }
    current = "cause" in current ? current.cause : undefined;
  }
  return null;
};
var validateCanonicalModel = async (bytes, report) => {
  try {
    const document = await parseDocx(bytes, {
      detectVariables: false,
      preloadFonts: false
    });
    const validation = validateFolioDocumentModel(document);
    const warningCount = document.warnings?.length ?? 0;
    if (!validation.valid) {
      report.checks.set("canonical-model", "failed");
    } else if (warningCount > 0) {
      report.checks.set("canonical-model", "indeterminate");
      addIssue(report, {
        check: "canonical-model",
        code: "parser-recovery",
        message: "The canonical parser reported recovery or preservation warnings.",
        severity: "warning",
        count: warningCount
      });
    } else {
      report.checks.set("canonical-model", "passed");
    }
    for (const issue of validation.issues) {
      addIssue(report, {
        check: "canonical-model",
        code: issue.severity === "error" ? "model-invalid" : "model-warning",
        message: issue.message,
        severity: issue.severity,
        modelPath: issue.path
      });
    }
  } catch (error) {
    const modelError = findModelValidationError(error);
    if (modelError !== null) {
      report.checks.set("canonical-model", "failed");
      for (const issue of modelError.issues) {
        addIssue(report, {
          check: "canonical-model",
          code: issue.severity === "error" ? "model-invalid" : "model-warning",
          message: issue.message,
          severity: issue.severity,
          modelPath: issue.path
        });
      }
      return;
    }
    report.checks.set("canonical-model", "indeterminate");
    addIssue(report, {
      check: "canonical-model",
      code: error instanceof DocxParseError ? "parser-unsupported" : "parser-failed",
      message: "The canonical document model could not be assessed.",
      severity: "warning"
    });
  }
};
var validateDocxConformance = async (bytes, options = {}) => {
  const report = createMutableReport();
  const containerType = detectDocxContainerType(bytes);
  if (containerType === DOCX_CONTAINER_TYPES.CFB && compoundFileContents(bytes) === COMPOUND_FILE_CONTENTS.otherFormat) {
    report.checks.set("archive-safety", "failed");
    addIssue(report, {
      check: "archive-safety",
      code: "legacy-container",
      message: "The input is a compound file without an encrypted OOXML package, such as a legacy binary .doc.",
      severity: "error"
    });
    return finishReport(report);
  }
  if (containerType === DOCX_CONTAINER_TYPES.CFB) {
    report.checks.set("archive-safety", "indeterminate");
    addIssue(report, {
      check: "archive-safety",
      code: "encrypted-container",
      message: "Encrypted containers require decryption before this profile can assess them.",
      severity: "warning"
    });
    return finishReport(report);
  }
  if (containerType !== DOCX_CONTAINER_TYPES.ZIP) {
    report.checks.set("archive-safety", "failed");
    addIssue(report, {
      check: "archive-safety",
      code: "container-not-zip",
      message: "The input is not a supported DOCX package container.",
      severity: "error"
    });
    return finishReport(report);
  }
  let archive;
  try {
    archive = await loadDocxArchive(bytes, options.archive);
    report.checks.set("archive-safety", "passed");
  } catch (error) {
    report.checks.set("archive-safety", "failed");
    addIssue(report, {
      check: "archive-safety",
      code: error instanceof DocxArchiveError ? `archive-${error.reason}` : "archive-load-failed",
      message: "The DOCX package could not be loaded within the configured safety limits.",
      severity: "error"
    });
    return finishReport(report);
  }
  if (!validateRequiredParts(archive, report)) {
    return finishReport(report);
  }
  let xml;
  try {
    xml = await validateXmlParts(archive, report);
  } catch (error) {
    report.checks.set("xml-well-formedness", "indeterminate");
    addIssue(report, {
      check: "xml-well-formedness",
      code: error instanceof DocxArchiveError ? `archive-${error.reason}` : "xml-read-failed",
      message: "The XML package parts could not be read within the configured safety limits.",
      severity: "warning"
    });
    return finishReport(report);
  }
  if (xml === null) {
    return finishReport(report);
  }
  if (!validatePackageRoots(xml, report)) {
    return finishReport(report);
  }
  validateConformanceClass(xml.documentXml, report);
  await validateCanonicalModel(bytes, report);
  return finishReport(report);
};
export {
  FOLIO_DOCX_CONFORMANCE_CHECKS,
  FOLIO_DOCX_CONFORMANCE_ISSUE_CODES,
  FOLIO_DOCX_CONFORMANCE_PROFILE,
  FOLIO_DOCX_CONFORMANCE_REPORT_VERSION,
  validateDocxConformance
};
