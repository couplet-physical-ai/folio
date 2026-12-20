// src/compare/field-characters.ts
import { canonicalJson } from "../utils/canonicalJson.js";
var FIELD_CHARACTER_XML = /^(?:<w:r(?:\s[^>]*)?>(?:<w:rPr>(?:(?!<\/w:rPr>)[\s\S])*<\/w:rPr>)?)?(?:<w:fldChar\b[^>]*\/>|<w:fldChar\b[^>]*>(?:(?!<\/w:fldChar>)[\s\S])*<\/w:fldChar>|<w:instrText\b[^>]*>[^<]*<\/w:instrText>)(?:<\/w:r>)?$/;
var fieldCharacterKey = (xml) => {
  if (!FIELD_CHARACTER_XML.test(xml))
    return null;
  return canonicalJson({
    type: "fieldCharacter",
    xml: xml.replaceAll(/\sw:rsid\w*="[^"]*"/g, "")
  });
};
var UNREVISABLE_ANNOTATION_XML = /^<(?:[\w.-]+:)?(?:proofErr|permStart|permEnd|customXml(?:Del|Ins|MoveFrom|MoveTo)Range(?:Start|End))[\s/>]/;
var isUnrevisableAnnotationXml = (xml) => UNREVISABLE_ANNOTATION_XML.test(xml);
export {
  fieldCharacterKey,
  isUnrevisableAnnotationXml
};
