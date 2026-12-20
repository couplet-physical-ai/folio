// src/docx/serializer/trackedChangeAttributes.ts
import { assertValidOoxmlNumericId, escapeXmlAttribute } from "@stll/docx-core";
import { normalizeRevisionId } from "@stll/docx-core/model";
import { DATE_UTC_ATTRIBUTE } from "../trackedChangeInfo.js";
var serializedTrackedChangeAuthor = (author) => (typeof author === "string" ? author.trim() : "") || "Unknown";
var trackedChangeAttributeEntries = (info) => {
  assertValidOoxmlNumericId({
    value: info.id,
    partPath: "word/*.xml",
    elementName: "tracked change",
    attributeName: "w:id"
  });
  const date = typeof info.date === "string" ? info.date.trim() : "";
  const rawUtcDate = info.utcDate;
  const utcDate = typeof rawUtcDate === "object" && rawUtcDate !== null && "value" in rawUtcDate && typeof rawUtcDate.value === "string" ? rawUtcDate.value.trim() : "";
  const rsid = "rsid" in info && typeof info.rsid === "string" ? info.rsid.trim() : "";
  const entries = [
    ["w:id", String(normalizeRevisionId(info.id))],
    ["w:author", serializedTrackedChangeAuthor(info.author)]
  ];
  if (date.length > 0) {
    entries.push(["w:date", date]);
  }
  if (utcDate.length > 0) {
    entries.push([DATE_UTC_ATTRIBUTE, utcDate]);
  }
  if (rsid.length > 0) {
    entries.push(["w:rsid", rsid]);
  }
  return entries;
};
var trackedChangeAttributeRecord = (info) => Object.fromEntries(trackedChangeAttributeEntries(info));
var serializeTrackedChangeAttributes = (info) => trackedChangeAttributeEntries(info).map(([name, value]) => `${name}="${escapeXmlAttribute(value)}"`).join(" ");
export {
  serializeTrackedChangeAttributes,
  serializedTrackedChangeAuthor,
  trackedChangeAttributeEntries,
  trackedChangeAttributeRecord
};
