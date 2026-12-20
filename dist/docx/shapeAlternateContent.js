// src/docx/shapeAlternateContent.ts
import { panic } from "better-result";
import { assertXmlResourceLimits } from "@stll/docx-core/xml/limits";
import { canonicalJson } from "../utils/canonicalJson.js";
import { OOXML_NAMESPACES } from "./serializer/partNamespaces.js";
import {
  captureVerbatimXml,
  isSafeCapturedXmlDocument
} from "./verbatimCapture.js";
import {
  cloneWithXmlnsDeclarations,
  getChildElements,
  getLocalName,
  getNamespacePrefix,
  getNamespaceUri,
  NAMESPACES,
  parseXmlDocument,
  WORDPROCESSINGML_NAMESPACE_URIS
} from "./xmlParser.js";
var shapeFingerprint = (shape) => canonicalJson(shape);
var shapeStructureFingerprint = (shape) => {
  const { textBody, ...shapeProperties } = shape;
  if (textBody === undefined) {
    return canonicalJson(shapeProperties);
  }
  const { content: _content, ...textBodyProperties } = textBody;
  return canonicalJson({ ...shapeProperties, textBody: textBodyProperties });
};
var isSoleBranchChild = (branch, element) => {
  const children = getChildElements(branch);
  return children.length === 1 && children[0] === element;
};
var captureShapeAlternateContent = ({
  shape,
  alternateContent,
  branch,
  drawing
}) => {
  if (getLocalName(alternateContent.name ?? "") !== "AlternateContent") {
    return;
  }
  if (!isSoleBranchChild(branch, drawing)) {
    return;
  }
  const selfContainedAlternateContent = cloneWithXmlnsDeclarations(alternateContent, {});
  return {
    verbatimXml: captureVerbatimXml(selfContainedAlternateContent),
    verbatimFingerprint: shapeFingerprint(shape),
    verbatimStructureFingerprint: shapeStructureFingerprint(shape)
  };
};
var refingerprintShapeAlternateContent = (shape, verbatimXml) => ({
  verbatimXml,
  verbatimFingerprint: shapeFingerprint(shape),
  verbatimStructureFingerprint: shapeStructureFingerprint(shape)
});
var descendantsNamed = ({
  root,
  namespaceUris,
  localName
}) => {
  const result = [];
  const visit = (element) => {
    for (const child of getChildElements(element)) {
      if (namespaceUris.has(getNamespaceUri(child) ?? "") && getLocalName(child.name ?? "") === localName) {
        result.push(child);
      }
      visit(child);
    }
  };
  visit(root);
  return result;
};
var branchNamed = (root, localName) => getChildElements(root).find((child) => getNamespaceUri(child) === NAMESPACES.mc && getLocalName(child.name ?? "") === localName);
var namespaceDeclarationsFor = (body) => {
  const declarations = {};
  const visit = (element) => {
    for (const name of [
      element.name ?? "",
      ...Object.keys(element.attributes ?? {})
    ]) {
      const prefix = getNamespacePrefix(name);
      const uri = prefix !== null && Object.hasOwn(OOXML_NAMESPACES, prefix) ? OOXML_NAMESPACES[prefix].uri : undefined;
      if (prefix !== "xmlns" && uri !== undefined) {
        declarations[`xmlns:${prefix}`] = uri;
      }
    }
    for (const child of element.elements ?? [])
      visit(child);
  };
  visit(body);
  return declarations;
};
var updateAlternateContentText = (capturedXml, drawingXml) => {
  assertXmlResourceLimits({ xml: capturedXml });
  assertXmlResourceLimits({ xml: drawingXml });
  const alternateContent = parseXmlDocument(capturedXml);
  const drawing = parseXmlDocument(`<root xmlns:w="${NAMESPACES.w}">${drawingXml}</root>`);
  if (alternateContent === null || drawing === null) {
    panic("Captured shape alternate content failed to parse during serialization.");
  }
  const choice = branchNamed(alternateContent, "Choice");
  const fallback = branchNamed(alternateContent, "Fallback");
  const choiceBodies = choice ? descendantsNamed({
    root: choice,
    namespaceUris: WORDPROCESSINGML_NAMESPACE_URIS,
    localName: "txbxContent"
  }) : [];
  const fallbackBodies = fallback ? descendantsNamed({
    root: fallback,
    namespaceUris: WORDPROCESSINGML_NAMESPACE_URIS,
    localName: "txbxContent"
  }) : [];
  const drawingBodies = descendantsNamed({
    root: drawing,
    namespaceUris: WORDPROCESSINGML_NAMESPACE_URIS,
    localName: "txbxContent"
  });
  if (choiceBodies.length !== 1 || fallbackBodies.length !== 1 || drawingBodies.length !== 1) {
    return;
  }
  const choiceBody = choiceBodies.at(0);
  const fallbackBody = fallbackBodies.at(0);
  const drawingBody = drawingBodies.at(0);
  if (choiceBody === undefined || fallbackBody === undefined || drawingBody === undefined) {
    return;
  }
  const qualifiedName = drawingBody.name ?? "txbxContent";
  const prefix = getNamespacePrefix(qualifiedName);
  const declaration = prefix === null ? "xmlns" : `xmlns:${prefix}`;
  const declarations = namespaceDeclarationsFor(drawingBody);
  const ignorable = Object.keys(declarations).map((name) => name.slice("xmlns:".length)).filter((declared) => Object.hasOwn(OOXML_NAMESPACES, declared) && OOXML_NAMESPACES[declared].ignorable);
  for (const body of [choiceBody, fallbackBody]) {
    body.name = qualifiedName;
    const stated = body.attributes?.["mc:Ignorable"];
    body.attributes = {
      ...declarations,
      ...body.attributes,
      [declaration]: NAMESPACES.w,
      ...ignorable.length === 0 ? {} : {
        "xmlns:mc": NAMESPACES.mc,
        "mc:Ignorable": [
          ...new Set([
            ...typeof stated === "string" ? stated.split(/\s+/u) : [],
            ...ignorable
          ])
        ].filter((value) => value !== "").join(" ")
      }
    };
    body.elements = drawingBody.elements ?? [];
  }
  const synchronizedXml = captureVerbatimXml(alternateContent);
  if (!isSafeCapturedXmlDocument(synchronizedXml)) {
    panic("Synchronized shape alternate content failed XML validation.");
  }
  return synchronizedXml;
};
var replayableShapeAlternateContent = (content) => {
  const captured = content.alternateContent;
  if (captured === undefined) {
    return;
  }
  if (captured.verbatimFingerprint === shapeFingerprint(content.shape)) {
    return captured.verbatimXml;
  }
  return;
};
var synchronizedTextShapeAlternateContent = (content, regeneratedDrawingXml) => {
  const captured = content.alternateContent;
  if (captured === undefined || captured.verbatimStructureFingerprint === undefined || captured.verbatimStructureFingerprint !== shapeStructureFingerprint(content.shape)) {
    return;
  }
  return updateAlternateContentText(captured.verbatimXml, regeneratedDrawingXml);
};
export {
  captureShapeAlternateContent,
  refingerprintShapeAlternateContent,
  replayableShapeAlternateContent,
  synchronizedTextShapeAlternateContent
};
