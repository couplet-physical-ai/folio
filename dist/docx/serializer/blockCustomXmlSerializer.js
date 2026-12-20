// src/docx/serializer/blockCustomXmlSerializer.ts
import { normalizeRevisionId } from "@stll/docx-core/model";
import { serializeTrackedChangeAttributes } from "./trackedChangeAttributes.js";
var startTag = (name, record) => `<w:${name} ${serializeTrackedChangeAttributes(record.info)}/>`;
var endTag = (name, record) => `<w:${name} w:id="${String(normalizeRevisionId(record.info.id))}"/>`;
var customXmlMarkupRevisionXml = (block) => {
  let before = "";
  let after = "";
  if (block.insertion !== undefined) {
    before += startTag("customXmlInsRangeStart", block.insertion);
    after = endTag("customXmlInsRangeEnd", block.insertion) + after;
  }
  if (block.deletion !== undefined) {
    before += startTag("customXmlDelRangeStart", block.deletion);
    after = endTag("customXmlDelRangeEnd", block.deletion) + after;
  }
  return { before, after };
};
var serializeBlockCustomXml = (block, serializeChild) => {
  const records = customXmlMarkupRevisionXml(block);
  return records.before + block.openingXml + block.content.map(serializeChild).join("") + block.closingXml + records.after;
};
export {
  customXmlMarkupRevisionXml,
  serializeBlockCustomXml
};
