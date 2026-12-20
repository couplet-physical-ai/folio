// src/docx/serializer/sdtPropertiesSerializer.ts
import { escapeXmlAttribute, serializeOnOffElement } from "@stll/docx-core";
import {
  assertSafePreservedMarkup,
  serializeSequenceChildren
} from "@stll/docx-core/schema";
import { statesControlKind } from "../sdtProperties.js";
import { withModelledControlState } from "../sdtPropertiesPatch.js";
import { serializeTextFormatting } from "./textFormattingSerializer.js";
import { isSingleWellFormedElement } from "./xmlUtils.js";
var listElement = (name, props) => {
  const lastValue = props.dropdownLastValue === undefined ? "" : ` w:lastValue="${escapeXmlAttribute(props.dropdownLastValue)}"`;
  const items = (props.listItems ?? []).map((item) => `<w:listItem w:displayText="${escapeXmlAttribute(item.displayText)}" w:value="${escapeXmlAttribute(item.value)}"/>`).join("");
  return `<w:${name}${lastValue}>${items}</w:${name}>`;
};
var synthesizedKind = (props) => {
  switch (props.sdtType) {
    case "plainText":
      return ["text", "<w:text/>"];
    case "date": {
      const fullDate = props.dateValueISO ? ` w:fullDate="${escapeXmlAttribute(props.dateValueISO)}"` : "";
      const format = props.dateFormat ? `<w:dateFormat w:val="${escapeXmlAttribute(props.dateFormat)}"/>` : "";
      return ["date", `<w:date${fullDate}>${format}</w:date>`];
    }
    case "dropdown":
      return ["dropDownList", listElement("dropDownList", props)];
    case "comboBox":
      return ["comboBox", listElement("comboBox", props)];
    case "checkbox":
      return [
        "equation",
        `<w14:checkbox><w14:checked w14:val="${props.checked ? "1" : "0"}"/></w14:checkbox>`
      ];
    case "picture":
      return ["picture", "<w:picture/>"];
    case "buildingBlockGallery":
      return ["docPartObj", "<w:docPartObj/>"];
    case "group":
      return ["group", "<w:group/>"];
    case "richText":
    case "unknown":
      return ["richText", ""];
    default: {
      const exhaustive = props.sdtType;
      return exhaustive;
    }
  }
};
var serializeSdtProperties = (props) => {
  assertSafePreservedMarkup(props.preserved);
  const modelled = [];
  if (props.alias !== undefined) {
    modelled.push([
      "alias",
      `<w:alias w:val="${escapeXmlAttribute(props.alias)}"/>`
    ]);
  }
  if (props.tag !== undefined) {
    modelled.push(["tag", `<w:tag w:val="${escapeXmlAttribute(props.tag)}"/>`]);
  }
  if (props.id !== undefined) {
    modelled.push(["id", `<w:id w:val="${props.id}"/>`]);
  }
  if (props.lock !== undefined) {
    modelled.push(["lock", `<w:lock w:val="${props.lock}"/>`]);
  }
  if (props.placeholder !== undefined) {
    modelled.push([
      "placeholder",
      `<w:placeholder><w:docPart w:val="${escapeXmlAttribute(props.placeholder)}"/></w:placeholder>`
    ]);
  }
  if (props.showingPlaceholder !== undefined) {
    modelled.push([
      "showingPlcHdr",
      serializeOnOffElement(props.showingPlaceholder, "showingPlcHdr")
    ]);
  }
  const captured = props.preserved?.children ?? [];
  let statedKind = false;
  const preserved = captured.map((child) => {
    if (!statesControlKind(child.xml)) {
      return child;
    }
    statedKind = true;
    return {
      index: child.index,
      xml: withModelledControlState(child.xml, props)
    };
  });
  if (!statedKind) {
    modelled.push(synthesizedKind(props));
  }
  const children = serializeSequenceChildren({
    container: "content-control-properties",
    modelled,
    preserved: props.preserved === undefined ? undefined : { children: preserved }
  });
  const body = children.join("");
  return body.length === 0 ? "<w:sdtPr/>" : `<w:sdtPr>${body}</w:sdtPr>`;
};
var serializeSdtEndProperties = (properties) => {
  if (properties.rawEndPropertiesXml && isSingleWellFormedElement(properties.rawEndPropertiesXml, "sdtEndPr")) {
    return properties.rawEndPropertiesXml;
  }
  const endProperties = properties.endProperties;
  if (endProperties === undefined) {
    return "";
  }
  const runProperties = serializeTextFormatting(endProperties.runProperties);
  return runProperties.length > 0 ? `<w:sdtEndPr>${runProperties}</w:sdtEndPr>` : "<w:sdtEndPr/>";
};
var serializeSdtPropertyElements = (properties) => `${serializeSdtProperties(properties)}${serializeSdtEndProperties(properties)}`;
var serializeSdtWrapper = (properties, contentXml) => {
  const propertyElements = serializeSdtPropertyElements(properties);
  const before = properties.rawSdtChildrenBeforeContent ?? "";
  const after = properties.rawSdtChildrenAfterContent ?? "";
  return `<w:sdt>${propertyElements}${before}<w:sdtContent>${contentXml}</w:sdtContent>${after}</w:sdt>`;
};
export {
  serializeSdtEndProperties,
  serializeSdtProperties,
  serializeSdtPropertyElements,
  serializeSdtWrapper
};
