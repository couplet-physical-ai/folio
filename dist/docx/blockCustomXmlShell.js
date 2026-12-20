// src/docx/blockCustomXmlShell.ts
import { captureVerbatimXml } from "./verbatimCapture.js";
import { cloneElement } from "./xmlParser.js";
var blockCustomXmlShell = (element) => {
  const shell = captureVerbatimXml(cloneElement(element, { elements: [] }));
  const name = element.name ?? "w:customXml";
  return {
    openingXml: shell.endsWith("/>") ? `${shell.slice(0, -2)}>` : shell,
    closingXml: `</${name}>`
  };
};
export {
  blockCustomXmlShell
};
