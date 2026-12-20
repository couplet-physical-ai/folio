// src/docx/styleReferenceResolution.ts
var STYLE_REFERENCE = /<w:(?:pStyle|rStyle|tblStyle)\b[^>]*\bw:val="(?<id>[^"]*)"/gu;
var STYLE_LINK = /<w:(?:basedOn|next|link)\b[^>]*\bw:val="(?<id>[^"]*)"/gu;
var STYLE_DEFINITION = /<w:style\b[^>]*\bw:styleId="(?<id>[^"]*)"/gu;
var idsIn = (xml, pattern) => {
  const ids = [];
  for (const match of xml.matchAll(pattern)) {
    const id = match.groups?.["id"];
    if (id !== undefined && id.length > 0) {
      ids.push(id);
    }
  }
  return ids;
};
var danglingStyleReferences = (stylesXml, parts) => {
  const defined = new Set(idsIn(stylesXml ?? "", STYLE_DEFINITION));
  const dangling = [];
  for (const [part, xml] of parts) {
    const references = part === "word/styles.xml" ? idsIn(xml, STYLE_LINK) : [...idsIn(xml, STYLE_REFERENCE), ...idsIn(xml, STYLE_LINK)];
    for (const styleId of references) {
      if (!defined.has(styleId)) {
        dangling.push({ styleId, part });
      }
    }
  }
  return dangling;
};
export {
  danglingStyleReferences
};
