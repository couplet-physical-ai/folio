// src/compare/reproducible-package.ts
import { readDocxZip } from "@stll/docx-core/zip";
var DOCX_COMPRESSION_LEVEL = 6;
var CORE_PROPERTIES_PATH = "docProps/core.xml";
var MODIFIED_ELEMENT = /<dcterms:modified[^<>]*>[^<]*<\/dcterms:modified>/u;
var withFixedModifiedDate = (corePropsXml, date) => corePropsXml.replace(MODIFIED_ELEMENT, `<dcterms:modified xsi:type="dcterms:W3CDTF">${date.toISOString()}</dcterms:modified>`);
var withFixedPackageDates = async (buffer, date) => {
  const zip = await readDocxZip(buffer);
  const coreProps = zip.entry(CORE_PROPERTIES_PATH);
  if (coreProps) {
    zip.set(CORE_PROPERTIES_PATH, withFixedModifiedDate(await coreProps.text(), date));
  }
  return (await zip.generate({ level: DOCX_COMPRESSION_LEVEL, modified: date })).buffer;
};
export {
  withFixedPackageDates
};
