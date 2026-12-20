// src/docx/xmlRootInsertion.ts
import { panic } from "better-result";
import { spliceXml } from "./selectiveXmlPatch.js";
var XML_TOKENS = /<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<!\[CDATA\[[\s\S]*?\]\]>|<(?:"[^"]*"|'[^']*'|[^'">])*>/gu;
var appendToXmlRoot = (xml, { rootName, markup }) => {
  for (const { 0: token, index } of xml.matchAll(XML_TOKENS)) {
    if (token.startsWith("</") && token.slice(2, -1).trim() === rootName)
      return spliceXml(xml, [{ start: index, end: index, newXml: markup }]) ?? panic("A root insertion must preserve XML ranges.");
    if (token.startsWith(`<${rootName}`) && /[\s/>]/u.test(token.charAt(rootName.length + 1)) && token.endsWith("/>")) {
      const end = index + token.length - 2;
      return spliceXml(xml, [
        { start: end, end: end + 2, newXml: `>${markup}</${rootName}>` }
      ]) ?? panic("A root insertion must preserve XML ranges.");
    }
  }
  return panic("A root insertion needs a closing root boundary.");
};
export {
  appendToXmlRoot
};
