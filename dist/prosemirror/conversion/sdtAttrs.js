// src/prosemirror/conversion/sdtAttrs.ts
var onOffFromDataset = (raw) => {
  if (raw === "true") {
    return true;
  }
  return raw === "false" ? false : null;
};
var sdtAttrsFromProperties = (properties) => ({
  sdtType: properties.sdtType,
  ...properties.alias !== undefined ? { alias: properties.alias } : {},
  ...properties.tag !== undefined ? { tag: properties.tag } : {},
  ...properties.id !== undefined ? { id: properties.id } : {},
  ...properties.lock !== undefined ? { lock: properties.lock } : {},
  ...properties.placeholder !== undefined ? { placeholder: properties.placeholder } : {},
  ...properties.showingPlaceholder !== undefined ? { showingPlaceholder: properties.showingPlaceholder } : {},
  ...properties.dateFormat !== undefined ? { dateFormat: properties.dateFormat } : {},
  ...properties.dateValueISO !== undefined ? { dateValueISO: properties.dateValueISO } : {},
  ...properties.listItems !== undefined ? { listItems: JSON.stringify(properties.listItems) } : {},
  ...properties.dropdownLastValue !== undefined ? { dropdownLastValue: properties.dropdownLastValue } : {},
  ...properties.checked !== undefined ? { checked: properties.checked } : {},
  ...properties.preserved !== undefined ? { _preserved: properties.preserved } : {},
  ...properties.rawEndPropertiesXml !== undefined ? { rawEndPropertiesXml: properties.rawEndPropertiesXml } : {},
  ...properties.endProperties !== undefined ? { endProperties: properties.endProperties } : {}
});
var sdtPropertiesFromAttrs = (attrs) => {
  const properties = { sdtType: attrs.sdtType };
  if (attrs.alias) {
    properties.alias = attrs.alias;
  }
  if (attrs.tag) {
    properties.tag = attrs.tag;
  }
  if (typeof attrs.id === "number") {
    properties.id = attrs.id;
  }
  if (attrs.lock) {
    properties.lock = attrs.lock;
  }
  if (attrs.placeholder) {
    properties.placeholder = attrs.placeholder;
  }
  if (attrs.showingPlaceholder !== undefined) {
    properties.showingPlaceholder = attrs.showingPlaceholder;
  }
  if (attrs.dateFormat) {
    properties.dateFormat = attrs.dateFormat;
  }
  if (attrs.dateValueISO) {
    properties.dateValueISO = attrs.dateValueISO;
  }
  if (attrs.listItems) {
    properties.listItems = decodeSdtListItems(attrs.listItems);
  }
  if (typeof attrs.dropdownLastValue === "string") {
    properties.dropdownLastValue = attrs.dropdownLastValue;
  }
  if (typeof attrs.checked === "boolean") {
    properties.checked = attrs.checked;
  }
  if (attrs._preserved) {
    properties.preserved = attrs._preserved;
  }
  if (attrs.rawEndPropertiesXml) {
    properties.rawEndPropertiesXml = attrs.rawEndPropertiesXml;
  }
  if (attrs.endProperties) {
    properties.endProperties = attrs.endProperties;
  }
  return properties;
};
var sdtPropertiesMatchAttrs = (properties, attrs) => JSON.stringify(sdtAttrsFromProperties(properties)) === JSON.stringify(sdtAttrsFromProperties(sdtPropertiesFromAttrs(attrs)));
var decodeSdtListItems = (rawItems) => {
  let parsed;
  try {
    parsed = JSON.parse(rawItems);
  } catch {
    throw new TypeError("Invalid ProseMirror sdt attrs: listItems is not valid JSON");
  }
  if (!Array.isArray(parsed)) {
    throw new TypeError("Invalid ProseMirror sdt attrs: listItems is not an array");
  }
  return parsed.map((item) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      throw new TypeError("Invalid ProseMirror sdt attrs: listItems contains an invalid item");
    }
    if (!("displayText" in item) || typeof item.displayText !== "string" || !("value" in item) || typeof item.value !== "string") {
      throw new TypeError("Invalid ProseMirror sdt attrs: listItems contains an invalid item");
    }
    return { displayText: item.displayText, value: item.value };
  });
};
export {
  decodeSdtListItems,
  onOffFromDataset,
  sdtAttrsFromProperties,
  sdtPropertiesFromAttrs,
  sdtPropertiesMatchAttrs
};
