// src/docx/serializer/sectionPropertiesSerializer.ts
import { escapeXmlAttribute, serializeOnOffElement } from "@stll/docx-core";
import { themeColorToken } from "@stll/docx-core/model";
import { serializeSequenceChildren } from "@stll/docx-core/schema";
import { serializePreservedAttributes } from "../attributeRemainder.js";
import { serializeSectionReferenceHistory } from "../sectionReferenceHistory.js";
import { serializeBorder } from "./borderSerializer.js";
import { serializeTrackedChangeAttributes } from "./trackedChangeAttributes.js";
import { intAttr } from "./xmlUtils.js";
var serializeHeaderReference = (ref) => `<w:headerReference w:type="${ref.type}" r:id="${escapeXmlAttribute(ref.rId)}"/>`;
var serializeFooterReference = (ref) => `<w:footerReference w:type="${ref.type}" r:id="${escapeXmlAttribute(ref.rId)}"/>`;
function serializeFootnoteProperties(props) {
  if (!props) {
    return "";
  }
  const parts = [];
  if (props.position) {
    parts.push(`<w:pos w:val="${props.position}"/>`);
  }
  if (props.numFmt) {
    let format = "";
    if (props.numFmtFormat !== undefined) {
      format = ` w:format="${escapeXmlAttribute(props.numFmtFormat)}"`;
    }
    parts.push(`<w:numFmt w:val="${props.numFmt}"${format}/>`);
  }
  if (props.numStart !== undefined) {
    parts.push(`<w:numStart w:val="${intAttr(props.numStart)}"/>`);
  }
  if (props.numRestart) {
    parts.push(`<w:numRestart w:val="${props.numRestart}"/>`);
  }
  return parts.length > 0 ? `<w:footnotePr>${parts.join("")}</w:footnotePr>` : "";
}
function serializeFootnoteColumns(props) {
  return props.footnoteColumns !== undefined ? `<w15:footnoteColumns w:val="${intAttr(props.footnoteColumns)}"/>` : "";
}
function serializeEndnoteProperties(props) {
  if (!props) {
    return "";
  }
  const parts = [];
  if (props.position) {
    parts.push(`<w:pos w:val="${props.position}"/>`);
  }
  if (props.numFmt) {
    let format = "";
    if (props.numFmtFormat !== undefined) {
      format = ` w:format="${escapeXmlAttribute(props.numFmtFormat)}"`;
    }
    parts.push(`<w:numFmt w:val="${props.numFmt}"${format}/>`);
  }
  if (props.numStart !== undefined) {
    parts.push(`<w:numStart w:val="${intAttr(props.numStart)}"/>`);
  }
  if (props.numRestart) {
    parts.push(`<w:numRestart w:val="${props.numRestart}"/>`);
  }
  return parts.length > 0 ? `<w:endnotePr>${parts.join("")}</w:endnotePr>` : "";
}
function serializePageSize(props) {
  const attrs = [];
  if (props.pageWidth !== undefined) {
    attrs.push(`w:w="${intAttr(props.pageWidth)}"`);
  }
  if (props.pageHeight !== undefined) {
    attrs.push(`w:h="${intAttr(props.pageHeight)}"`);
  }
  if (props.orientation !== undefined) {
    attrs.push(`w:orient="${props.orientation}"`);
  }
  return attrs.length > 0 ? `<w:pgSz ${attrs.join(" ")}/>` : "";
}
function serializePageMargins(props) {
  const attrs = [];
  if (props.marginTop !== undefined) {
    attrs.push(`w:top="${intAttr(props.marginTop)}"`);
  }
  if (props.marginRight !== undefined) {
    attrs.push(`w:right="${intAttr(props.marginRight)}"`);
  }
  if (props.marginBottom !== undefined) {
    attrs.push(`w:bottom="${intAttr(props.marginBottom)}"`);
  }
  if (props.marginLeft !== undefined) {
    attrs.push(`w:left="${intAttr(props.marginLeft)}"`);
  }
  if (props.headerDistance !== undefined) {
    attrs.push(`w:header="${intAttr(props.headerDistance)}"`);
  }
  if (props.footerDistance !== undefined) {
    attrs.push(`w:footer="${intAttr(props.footerDistance)}"`);
  }
  if (props.gutter !== undefined) {
    attrs.push(`w:gutter="${intAttr(props.gutter)}"`);
  }
  return attrs.length > 0 ? `<w:pgMar ${attrs.join(" ")}/>` : "";
}
function serializePaperSource(props) {
  const attrs = [];
  if (props.paperSrcFirst !== undefined) {
    attrs.push(`w:first="${intAttr(props.paperSrcFirst)}"`);
  }
  if (props.paperSrcOther !== undefined) {
    attrs.push(`w:other="${intAttr(props.paperSrcOther)}"`);
  }
  return attrs.length > 0 ? `<w:paperSrc ${attrs.join(" ")}/>` : "";
}
function serializeColumns(props) {
  if (props.columnCount === undefined && !props.columns?.length && props.columnSpace === undefined && props.equalWidth === undefined && props.separator === undefined) {
    return "";
  }
  const attrs = [];
  if (props.columnCount !== undefined && props.columnCount >= 1) {
    attrs.push(`w:num="${intAttr(props.columnCount)}"`);
  }
  if (props.columnSpace !== undefined) {
    attrs.push(`w:space="${intAttr(props.columnSpace)}"`);
  }
  if (props.equalWidth !== undefined) {
    attrs.push(`w:equalWidth="${props.equalWidth ? "1" : "0"}"`);
  }
  if (props.separator !== undefined) {
    attrs.push(`w:sep="${props.separator ? "1" : "0"}"`);
  }
  const colElements = (props.columns ?? []).map((col) => {
    const colAttrs = [];
    if (col.width !== undefined) {
      colAttrs.push(`w:w="${intAttr(col.width)}"`);
    }
    if (col.space !== undefined) {
      colAttrs.push(`w:space="${intAttr(col.space)}"`);
    }
    return `<w:col ${colAttrs.join(" ")}/>`;
  }).join("");
  if (attrs.length === 0 && !colElements) {
    return "";
  }
  const attrsStr = attrs.length > 0 ? ` ${attrs.join(" ")}` : "";
  return `<w:cols${attrsStr}>${colElements}</w:cols>`;
}
function serializeLineNumbers(props) {
  if (!props.lineNumbers) {
    return "";
  }
  const attrs = [];
  const ln = props.lineNumbers;
  if (ln.countBy !== undefined) {
    attrs.push(`w:countBy="${intAttr(ln.countBy)}"`);
  }
  if (ln.start !== undefined) {
    attrs.push(`w:start="${intAttr(ln.start)}"`);
  }
  if (ln.distance !== undefined) {
    attrs.push(`w:distance="${intAttr(ln.distance)}"`);
  }
  if (ln.restart) {
    attrs.push(`w:restart="${ln.restart}"`);
  }
  return attrs.length > 0 ? `<w:lnNumType ${attrs.join(" ")}/>` : "<w:lnNumType/>";
}
function serializePageNumbering(props) {
  if (!props.pageNumbering) {
    return "";
  }
  const attrs = [];
  const pageNumbering = props.pageNumbering;
  if (pageNumbering.format) {
    attrs.push(`w:fmt="${pageNumbering.format}"`);
  }
  if (pageNumbering.start !== undefined) {
    attrs.push(`w:start="${intAttr(pageNumbering.start)}"`);
  }
  if (pageNumbering.chapterStyle !== undefined) {
    attrs.push(`w:chapStyle="${intAttr(pageNumbering.chapterStyle)}"`);
  }
  if (pageNumbering.chapterSeparator) {
    attrs.push(`w:chapSep="${escapeXmlAttribute(pageNumbering.chapterSeparator)}"`);
  }
  return attrs.length > 0 ? `<w:pgNumType ${attrs.join(" ")}/>` : "";
}
function serializePageBorders(props) {
  if (!props.pageBorders) {
    return "";
  }
  const attrs = [];
  const borderElements = [];
  const pb = props.pageBorders;
  if (pb.display) {
    attrs.push(`w:display="${pb.display}"`);
  }
  if (pb.offsetFrom) {
    attrs.push(`w:offsetFrom="${pb.offsetFrom}"`);
  }
  if (pb.zOrder) {
    attrs.push(`w:zOrder="${pb.zOrder}"`);
  }
  for (const [key, elementName] of [
    ["top", "top"],
    ["left", "left"],
    ["bottom", "bottom"],
    ["right", "right"]
  ]) {
    const xml = serializeBorder(pb[key], elementName);
    if (xml) {
      borderElements.push(xml);
    }
  }
  const attrsStr = attrs.length > 0 ? ` ${attrs.join(" ")}` : "";
  if (borderElements.length === 0) {
    return `<w:pgBorders${attrsStr}/>`;
  }
  return `<w:pgBorders${attrsStr}>${borderElements.join("")}</w:pgBorders>`;
}
function serializeBackground(props) {
  if (!props.background) {
    return "";
  }
  const attrs = [];
  const { background } = props;
  if (background.color?.auto) {
    attrs.push('w:color="auto"');
  } else if (background.color?.rgb) {
    attrs.push(`w:color="${escapeXmlAttribute(background.color.rgb)}"`);
  }
  const backgroundThemeColor = background.themeColor ?? background.color?.themeColor;
  if (backgroundThemeColor !== undefined) {
    attrs.push(`w:themeColor="${escapeXmlAttribute(themeColorToken(backgroundThemeColor))}"`);
  }
  if (background.themeTint ?? background.color?.themeTint) {
    attrs.push(`w:themeTint="${escapeXmlAttribute(background.themeTint ?? background.color?.themeTint ?? "")}"`);
  }
  if (background.themeShade ?? background.color?.themeShade) {
    attrs.push(`w:themeShade="${escapeXmlAttribute(background.themeShade ?? background.color?.themeShade ?? "")}"`);
  }
  return attrs.length > 0 ? `<w:background ${attrs.join(" ")}/>` : "";
}
function serializeDocGrid(props) {
  if (!props.docGrid) {
    return "";
  }
  const attrs = [];
  const dg = props.docGrid;
  if (dg.type) {
    attrs.push(`w:type="${dg.type}"`);
  }
  if (dg.linePitch !== undefined) {
    attrs.push(`w:linePitch="${intAttr(dg.linePitch)}"`);
  }
  if (dg.charSpace !== undefined) {
    attrs.push(`w:charSpace="${intAttr(dg.charSpace)}"`);
  }
  return attrs.length > 0 ? `<w:docGrid ${attrs.join(" ")}/>` : "<w:docGrid/>";
}
function serializeSectionPropertyChange(change) {
  const {
    headerReferences: _headers,
    footerReferences: _footers,
    ...previous
  } = change.previousProperties ?? {};
  const previousSectPrXml = serializeSectionProperties(previous) || "<w:sectPr/>";
  const history = serializeSectionReferenceHistory(change.previousReferences);
  return `<w:sectPrChange ${serializeTrackedChangeAttributes(change.info)}>${previousSectPrXml}${history}</w:sectPrChange>`;
}
function serializeSectionProperties(props) {
  if (!props) {
    return "";
  }
  const parts = serializeSequenceChildren({
    container: "section-properties",
    modelled: [
      [
        "headerReference",
        (props.headerReferences ?? []).map(serializeHeaderReference).join("")
      ],
      [
        "footerReference",
        (props.footerReferences ?? []).map(serializeFooterReference).join("")
      ],
      [
        "footnotePr",
        serializeFootnoteProperties(props.footnotePr) + serializeFootnoteColumns(props)
      ],
      ["endnotePr", serializeEndnoteProperties(props.endnotePr)],
      [
        "type",
        props.sectionStart ? `<w:type w:val="${props.sectionStart}"/>` : ""
      ],
      ["pgSz", serializePageSize(props)],
      ["pgMar", serializePageMargins(props)],
      ["paperSrc", serializePaperSource(props)],
      ["pgBorders", serializePageBorders(props) + serializeBackground(props)],
      ["lnNumType", serializeLineNumbers(props)],
      ["pgNumType", serializePageNumbering(props)],
      ["cols", serializeColumns(props)],
      ["formProt", serializeOnOffElement(props.formProtection, "formProt")],
      [
        "vAlign",
        props.verticalAlign ? `<w:vAlign w:val="${props.verticalAlign}"/>` : ""
      ],
      ["noEndnote", serializeOnOffElement(props.noEndnote, "noEndnote")],
      ["titlePg", serializeOnOffElement(props.titlePg, "titlePg")],
      [
        "textDirection",
        props.textDirection ? `<w:textDirection w:val="${props.textDirection}"/>` : ""
      ],
      ["bidi", serializeOnOffElement(props.bidi, "bidi")],
      ["rtlGutter", serializeOnOffElement(props.rtlGutter, "rtlGutter")],
      ["docGrid", serializeDocGrid(props)],
      [
        "printerSettings",
        props.printerSettingsRelationshipId ? `<w:printerSettings r:id="${escapeXmlAttribute(props.printerSettingsRelationshipId)}"/>` : ""
      ],
      [
        "sectPrChange",
        (props.propertyChanges ?? []).map(serializeSectionPropertyChange).join("")
      ]
    ],
    preserved: props.preserved
  });
  const attributes = serializePreservedAttributes([], props.preservedAttributes);
  const startTag = attributes.length > 0 ? `<w:sectPr ${attributes.join(" ")}` : "<w:sectPr";
  if (parts.length > 0) {
    return `${startTag}>${parts.join("")}</w:sectPr>`;
  }
  if (Object.keys(props).some((key) => key !== "preservedAttributes")) {
    return "";
  }
  if (attributes.length > 0) {
    return `${startTag}/>`;
  }
  return "<w:sectPr/>";
}
export {
  serializeSectionProperties
};
