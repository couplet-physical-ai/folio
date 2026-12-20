// src/docx/encryption/containerFormat.ts
var DOCX_CONTAINER_TYPES = {
  ZIP: "zip",
  CFB: "cfb",
  UNKNOWN: "unknown"
};
var ZIP_SIGNATURE = [80, 75, 3, 4];
var OLE_SIGNATURE = [208, 207, 17, 224, 161, 177, 26, 225];
var startsWith = (bytes, signature) => {
  if (bytes.length < signature.length) {
    return false;
  }
  for (let i = 0;i < signature.length; i++) {
    if (bytes[i] !== signature[i]) {
      return false;
    }
  }
  return true;
};
var detectDocxContainerType = (data) => {
  const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
  if (startsWith(bytes, ZIP_SIGNATURE)) {
    return DOCX_CONTAINER_TYPES.ZIP;
  }
  if (startsWith(bytes, OLE_SIGNATURE)) {
    return DOCX_CONTAINER_TYPES.CFB;
  }
  return DOCX_CONTAINER_TYPES.UNKNOWN;
};
export {
  DOCX_CONTAINER_TYPES,
  detectDocxContainerType
};
