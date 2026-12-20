// src/docx/serializer/blockSdtSerializer.ts
import { serializeSdtWrapper } from "./sdtPropertiesSerializer.js";
function serializeBlockSdt(blockSdt, serializeChild) {
  const props = blockSdt.properties;
  const contentXml = blockSdt.content.map(serializeChild).join("");
  return serializeSdtWrapper(props, contentXml);
}
export {
  serializeBlockSdt
};
