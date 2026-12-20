// src/prosemirror/extensions/marks/markUtils.ts
import { toggleMark } from "prosemirror-commands";
import { readThemeColor } from "@stll/docx-core/model";
import { isContentLocked } from "../../../content-controls/mutateContentControls.js";
import { FONT_THEME_VALUES } from "../../../types/documentEnumValues.js";
import { mergeFontFamily } from "../../../utils/fontFamilyMerge.js";
import { normalizeHorizontalScalePercent } from "../../../utils/horizontalScale.js";
import {
  expectCharacterSpacingMarkAttrs,
  expectCharacterStyleMarkAttrs,
  expectEmphasisMarkAttrs,
  expectFontFamilyMarkAttrs,
  expectParagraphAttrs,
  expectRunFormattingOverrideMarkAttrs,
  expectRunShadingMarkAttrs,
  expectStrikeMarkAttrs,
  expectTextEffectMarkAttrs
} from "../../attrs/index.js";
import {
  canonicalRunFormatting,
  withCanonicalCommand
} from "../../canonicalCommands.js";
import { canonicalSelectionRanges } from "../../canonicalSelectionRange.js";
import { caretWordAround } from "../../caretWord.js";
import {
  runShadingAttrsToShading,
  shadingToRunShadingAttrs
} from "../../conversion/runShadingMark.js";
import { documentMarkType } from "../../documentSchema.js";
import { selectRunFormattingCarrierRepresentations } from "../../runFormattingInlineCarriers.js";
import { RUN_FORMATTING_MARK_NAMES } from "../../runFormattingMarkNames.js";
import { hasRunFormattingOverrideAttrs } from "../../runFormattingProvenance.js";
import {
  COMPLEX_SCRIPT_RUN_PROPERTY_KEYS
} from "../../schema/marks.js";
import {
  applyRunFormattingOverrideMark,
  buildRunFormattingOverrideAttrs
} from "./RunFormattingOverrideExtension.js";
var isContentLockedControl = (node) => (node.type.name === "sdt" || node.type.name === "blockSdt") && isContentLocked(node.attrs["lock"]);
var selectionTouchesContentLockedControl = (state) => {
  const { $from, $to } = state.selection;
  const hasLockedAncestor = (position) => {
    for (let depth = 1;depth <= position.depth; depth += 1) {
      if (isContentLockedControl(position.node(depth)))
        return true;
    }
    return false;
  };
  if (hasLockedAncestor($from) || hasLockedAncestor($to))
    return true;
  if (state.selection.empty)
    return false;
  let touchesLockedControl = false;
  canonicalSelectionRanges(state).forEach(({ from, to }) => {
    state.doc.nodesBetween(from, to, (node) => {
      if (isContentLockedControl(node)) {
        touchesLockedControl = true;
        return false;
      }
      return true;
    });
  });
  return touchesLockedControl;
};
var withRunFormattingLock = (command, describe) => {
  const guarded = (state, dispatch, view) => selectionTouchesContentLockedControl(state) ? false : command(state, dispatch, view);
  return withCanonicalCommand(guarded, (state) => selectionTouchesContentLockedControl(state) ? [] : describe(state));
};
var isFontTheme = (value) => value !== undefined && FONT_THEME_VALUES.some((theme) => theme === value);
var fontFamilyAttrsToFormatting = ({
  ascii,
  hAnsi,
  eastAsia,
  cs,
  hint,
  asciiTheme,
  hAnsiTheme,
  eastAsiaTheme,
  csTheme
}) => ({
  ...ascii !== undefined ? { ascii } : {},
  ...hAnsi !== undefined ? { hAnsi } : {},
  ...eastAsia !== undefined ? { eastAsia } : {},
  ...cs !== undefined ? { cs } : {},
  ...hint !== undefined ? { hint } : {},
  ...isFontTheme(asciiTheme) ? { asciiTheme } : {},
  ...hAnsiTheme !== undefined ? { hAnsiTheme } : {},
  ...eastAsiaTheme !== undefined ? { eastAsiaTheme } : {},
  ...csTheme !== undefined ? { csTheme } : {}
});
function marksToTextFormatting(marks) {
  const formatting = {};
  for (const mark of marks) {
    switch (mark.type.name) {
      case "bold":
        formatting.bold = true;
        break;
      case "italic":
        formatting.italic = true;
        break;
      case "underline": {
        const underlineStyle = typeof mark.attrs["style"] === "string" ? mark.attrs["style"] : "single";
        formatting.underline = {
          style: underlineStyle,
          ...mark.attrs["color"] !== null && mark.attrs["color"] !== undefined ? { color: mark.attrs["color"] } : {}
        };
        break;
      }
      case "strike":
        if (expectStrikeMarkAttrs(mark).double) {
          formatting.doubleStrike = true;
        } else {
          formatting.strike = true;
        }
        break;
      case "textColor": {
        const colorRgb = mark.attrs["rgb"] !== null && mark.attrs["rgb"] !== undefined ? String(mark.attrs["rgb"]) : undefined;
        const colorTheme = mark.attrs["themeColor"] !== null && mark.attrs["themeColor"] !== undefined ? readThemeColor(String(mark.attrs["themeColor"])) : undefined;
        const colorTint = mark.attrs["themeTint"] !== null && mark.attrs["themeTint"] !== undefined ? String(mark.attrs["themeTint"]) : undefined;
        const colorShade = mark.attrs["themeShade"] !== null && mark.attrs["themeShade"] !== undefined ? String(mark.attrs["themeShade"]) : undefined;
        formatting.color = {
          ...colorRgb !== undefined ? { rgb: colorRgb } : {},
          ...colorTheme !== undefined ? { themeColor: colorTheme } : {},
          ...colorTint !== undefined ? { themeTint: colorTint } : {},
          ...colorShade !== undefined ? { themeShade: colorShade } : {}
        };
        break;
      }
      case "highlight":
        formatting.highlight = String(mark.attrs["color"]);
        break;
      case "runShading":
        formatting.shading = runShadingAttrsToShading(expectRunShadingMarkAttrs(mark));
        break;
      case "fontSize":
        formatting.fontSize = Number(mark.attrs["size"]);
        break;
      case "fontFamily": {
        formatting.fontFamily = fontFamilyAttrsToFormatting(expectFontFamilyMarkAttrs(mark));
        break;
      }
      case "language": {
        const val = mark.attrs["val"];
        const eastAsia = mark.attrs["eastAsia"];
        const bidi = mark.attrs["bidi"];
        formatting.language = {
          ...typeof val === "string" ? { val } : {},
          ...typeof eastAsia === "string" ? { eastAsia } : {},
          ...typeof bidi === "string" ? { bidi } : {}
        };
        break;
      }
      case "superscript":
        formatting.vertAlign = "superscript";
        break;
      case "subscript":
        formatting.vertAlign = "subscript";
        break;
      case "allCaps":
        formatting.allCaps = true;
        break;
      case "smallCaps":
        formatting.smallCaps = true;
        break;
      case "characterSpacing": {
        const attrs = expectCharacterSpacingMarkAttrs(mark);
        if (attrs.spacing !== undefined) {
          formatting.spacing = attrs.spacing;
        }
        if (attrs.position !== undefined) {
          formatting.position = attrs.position;
        }
        const scale = normalizeHorizontalScalePercent(attrs.scale);
        if (scale !== undefined) {
          formatting.scale = scale;
        }
        if (attrs.kerning !== undefined) {
          formatting.kerning = attrs.kerning;
        }
        break;
      }
      case "emboss":
        formatting.emboss = true;
        break;
      case "imprint":
        formatting.imprint = true;
        break;
      case "hidden":
        formatting.hidden = true;
        break;
      case "textShadow":
        formatting.shadow = true;
        break;
      case "emphasisMark":
        formatting.emphasisMark = expectEmphasisMarkAttrs(mark).type || "dot";
        break;
      case "textOutline":
        formatting.outline = true;
        break;
      case "rtl":
        formatting.rtl = true;
        break;
      case "textEffect":
        formatting.effect = expectTextEffectMarkAttrs(mark).effect;
        break;
      case "runFormattingOverride":
        applyRunFormattingOverrideMark(formatting, mark);
        break;
      case "characterStyle":
        formatting.styleId = expectCharacterStyleMarkAttrs(mark).styleId;
        break;
      default:
        break;
    }
  }
  return formatting;
}
function saveStoredMarksToParagraph(state, tr, marks) {
  const { $from } = state.selection;
  const paragraph = $from.parent;
  if (paragraph.type.name !== "paragraph") {
    return tr;
  }
  if (paragraph.textContent.length > 0) {
    return tr;
  }
  const attrs = expectParagraphAttrs(paragraph);
  const defaultTextFormatting = marks.length === 0 ? null : marksToTextFormatting(marks);
  return tr.setNodeMarkup($from.before(), undefined, {
    ...paragraph.attrs,
    defaultTextFormatting,
    _originalFormatting: {
      ...attrs._originalFormatting,
      runProperties: defaultTextFormatting ?? undefined
    }
  });
}
function dispatchStoredMarks(state, dispatch, marks) {
  let tr = state.tr;
  tr = saveStoredMarksToParagraph(state, tr, marks);
  tr.setStoredMarks(marks);
  dispatch(tr);
}
function compactAttrs(attrs) {
  if (!attrs) {
    return {};
  }
  const result = {};
  for (const [key, value] of Object.entries(attrs)) {
    if (value !== null && value !== undefined) {
      result[key] = value;
    }
  }
  return result;
}
function mergeMarkAttrs(markType, currentMark, nextAttrs) {
  const next = compactAttrs(nextAttrs);
  switch (markType.name) {
    case "fontFamily": {
      const current = currentMark ? fontFamilyAttrsToFormatting(expectFontFamilyMarkAttrs(currentMark)) : undefined;
      const incoming = fontFamilyAttrsToFormatting(expectFontFamilyMarkAttrs(markType.create(next)));
      return mergeFontFamily(current, incoming);
    }
    case "underline":
      return {
        ...compactAttrs(currentMark?.attrs),
        ...next
      };
    default:
      return nextAttrs;
  }
}
function markRequiresAttrMerge(markType) {
  return markType.name === "fontFamily" || markType.name === "underline";
}
function createMarkWithMergedAttrs(markType, currentMark, nextAttrs) {
  if (!markRequiresAttrMerge(markType)) {
    return markType.create(nextAttrs);
  }
  return markType.create(mergeMarkAttrs(markType, currentMark, nextAttrs));
}
var canonicalSetMarkFormatting = ({
  state,
  type,
  attrs
}) => {
  const markType = documentMarkType(state, type);
  const { empty } = state.selection;
  if (empty) {
    const current = markType.isInSet(state.storedMarks ?? state.selection.$from.marks());
    return canonicalRunFormatting(state, marksToTextFormatting([
      createMarkWithMergedAttrs(markType, current, attrs)
    ]));
  }
  return canonicalSelectionRanges(state).flatMap(({ from, to }) => selectRunFormattingCarrierRepresentations({ doc: state.doc, from, to }).map((representation) => ({
    type: "formatRun",
    from: representation.from,
    to: representation.to,
    patch: marksToTextFormatting([
      createMarkWithMergedAttrs(markType, markType.isInSet(representation.node.marks), attrs)
    ])
  })));
};
function setMark(type, attrs) {
  const command = (state, dispatch) => {
    const markType = documentMarkType(state, type);
    const { empty } = state.selection;
    if (empty) {
      if (dispatch) {
        const current = state.storedMarks ?? state.selection.$from.marks();
        const currentMark = markType.isInSet(current);
        const marks = markType.isInSet(current) ? current.filter((m) => m.type !== markType) : current;
        const mark = createMarkWithMergedAttrs(markType, currentMark, attrs);
        dispatchStoredMarks(state, dispatch, [...marks, mark]);
      }
      return true;
    }
    if (dispatch) {
      if (!markRequiresAttrMerge(markType)) {
        let tr = state.tr;
        canonicalSelectionRanges(state).forEach(({ from, to }) => {
          tr = tr.addMark(from, to, markType.create(attrs));
        });
        dispatch(tr.scrollIntoView());
        return true;
      }
      let tr = state.tr;
      canonicalSelectionRanges(state).forEach(({ from, to }) => {
        state.doc.nodesBetween(from, to, (node, pos) => {
          if (!node.isText) {
            return;
          }
          const start = Math.max(from, pos);
          const end = Math.min(to, pos + node.nodeSize);
          const currentMark = markType.isInSet(node.marks);
          const mark = createMarkWithMergedAttrs(markType, currentMark, attrs);
          tr = tr.addMark(start, end, mark);
        });
      });
      dispatch(tr.scrollIntoView());
    }
    return true;
  };
  if (!RUN_FORMATTING_MARK_NAMES.has(type.name))
    return command;
  return withRunFormattingLock(command, (state) => canonicalSetMarkFormatting({ state, type, attrs }));
}
var DIRECT_FONT_PROPERTIES = ["color", "fontFamily", "fontSize"];
var updatePairedToggleAttrs = (attrs, property, enabled) => {
  const next = { ...attrs };
  const complexProperty = property === "bold" ? "boldCs" : "italicCs";
  if (property === "bold") {
    next.bold = enabled;
    next.boldCs = enabled;
  } else {
    next.italic = enabled;
    next.italicCs = enabled;
  }
  const absences = next.complexScriptPropertyAbsences?.filter((candidate) => candidate !== complexProperty);
  if (absences && absences.length > 0) {
    next.complexScriptPropertyAbsences = absences;
  } else {
    delete next.complexScriptPropertyAbsences;
  }
  return next;
};
var updateFontSizeCompanionAttrs = (attrs, size) => {
  const next = { ...attrs };
  const directFontProperties = new Set(next.directFontProperties ?? []);
  if (size === undefined) {
    delete next.fontSizeCs;
    directFontProperties.delete("fontSize");
  } else {
    next.fontSizeCs = size;
    directFontProperties.add("fontSize");
  }
  if (directFontProperties.size > 0) {
    next.directFontProperties = DIRECT_FONT_PROPERTIES.filter((property) => directFontProperties.has(property));
  } else {
    delete next.directFontProperties;
  }
  const absences = next.complexScriptPropertyAbsences?.filter((candidate) => candidate !== "fontSizeCs");
  if (absences && absences.length > 0) {
    next.complexScriptPropertyAbsences = absences;
  } else {
    delete next.complexScriptPropertyAbsences;
  }
  return next;
};
var updateRunFormattingOverrideMarks = (marks, overrideType, update) => {
  const existing = overrideType.isInSet(marks);
  const attrs = update(existing ? expectRunFormattingOverrideMarkAttrs(existing) : {});
  const withoutExisting = marks.filter((mark) => mark.type !== overrideType);
  return hasRunFormattingOverrideAttrs(attrs) ? overrideType.create(attrs).addToSet(withoutExisting) : withoutExisting;
};
var updateRunFormattingOverride = (state, tr, update) => {
  const overrideType = state.schema.marks["runFormattingOverride"];
  if (!overrideType) {
    return tr;
  }
  const { empty } = state.selection;
  if (empty) {
    const marks = updateRunFormattingOverrideMarks(tr.storedMarks ?? state.storedMarks ?? state.selection.$from.marks(), overrideType, update);
    saveStoredMarksToParagraph(state, tr, marks);
    tr.setStoredMarks(marks);
    return tr;
  }
  const representations = canonicalSelectionRanges(state).flatMap(({ from, to }) => selectRunFormattingCarrierRepresentations({ doc: tr.doc, from, to }));
  for (const representation of representations) {
    const { node, position } = representation;
    const nextMarks = updateRunFormattingOverrideMarks(node.marks, overrideType, update);
    if (node.isText) {
      tr.removeMark(representation.from, representation.to, overrideType);
      const nextOverride = overrideType.isInSet(nextMarks);
      if (nextOverride) {
        tr.addMark(representation.from, representation.to, nextOverride);
      }
      continue;
    }
    tr.setNodeMarkup(position, undefined, node.attrs, nextMarks);
  }
  return tr;
};
var withRunFormattingOverride = (command, update) => (state, dispatch) => command(state, dispatch ? (tr) => {
  dispatch(updateRunFormattingOverride(state, tr, update));
} : undefined);
var toggleDocumentMark = (type) => {
  const command = (state, dispatch, view) => {
    const markType = documentMarkType(state, type);
    const nextCommand = isMarkActive(state, markType) ? removeMark(markType) : setMark(markType, {});
    return nextCommand(state, dispatch, view);
  };
  if (!RUN_FORMATTING_MARK_NAMES.has(type.name))
    return command;
  return withRunFormattingLock(command, (state) => {
    const markType = documentMarkType(state, type);
    const formatting = marksToTextFormatting([markType.create()]);
    if (!isMarkActive(state, markType))
      return canonicalRunFormatting(state, formatting);
    const keys = markType.name === "strike" ? ["strike", "doubleStrike"] : Object.keys(formatting);
    return canonicalRunFormatting(state, Object.fromEntries(keys.map((key) => [key, null])));
  });
};
var toggleMarkForAllScripts = (type, property) => withRunFormattingLock((state, dispatch) => {
  const markType = documentMarkType(state, type);
  const enabled = !isMarkActive(state, markType);
  return withRunFormattingOverride(toggleMark(markType), (attrs) => updatePairedToggleAttrs(attrs, property, enabled))(state, dispatch);
}, (state) => {
  const enabled = !isMarkActive(state, documentMarkType(state, type));
  const patch = property === "bold" ? { bold: enabled, boldCs: enabled } : { italic: enabled, italicCs: enabled };
  return canonicalRunFormatting(state, patch);
});
var setFontSizeForAllScripts = (markType, size) => withRunFormattingLock(withRunFormattingOverride(setMark(markType, { size }), (attrs) => updateFontSizeCompanionAttrs(attrs, size)), (state) => canonicalRunFormatting(state, { fontSize: size, fontSizeCs: size }));
var clearFontSizeForAllScripts = (markType) => withRunFormattingLock(withRunFormattingOverride(removeMark(markType), (attrs) => updateFontSizeCompanionAttrs(attrs, undefined)), (state) => canonicalRunFormatting(state, { fontSize: null, fontSizeCs: null }));
function selectionHasVisibleUnderline(state, markType) {
  const { empty, $from } = state.selection;
  if (empty) {
    const mark = markType.isInSet(state.storedMarks ?? $from.marks());
    return mark !== undefined && mark.attrs["style"] !== "none";
  }
  let hasVisibleUnderline = false;
  canonicalSelectionRanges(state).forEach(({ from, to }) => {
    state.doc.nodesBetween(from, to, (node) => {
      if (!node.isText) {
        return true;
      }
      const mark = markType.isInSet(node.marks);
      if (mark && mark.attrs["style"] !== "none") {
        hasVisibleUnderline = true;
        return false;
      }
      return true;
    });
  });
  return hasVisibleUnderline;
}
function toggleUnderlineMark(markType) {
  return withRunFormattingLock((state, dispatch) => setMark(markType, {
    style: selectionHasVisibleUnderline(state, documentMarkType(state, markType)) ? "none" : "single"
  })(state, dispatch), (state) => canonicalSetMarkFormatting({
    state,
    type: markType,
    attrs: {
      style: selectionHasVisibleUnderline(state, documentMarkType(state, markType)) ? "none" : "single"
    }
  }));
}
function removeMark(type) {
  const command = (state, dispatch) => {
    const markType = documentMarkType(state, type);
    const { empty } = state.selection;
    if (empty) {
      if (dispatch) {
        const marks = (state.storedMarks ?? state.selection.$from.marks()).filter((m) => m.type !== markType);
        dispatchStoredMarks(state, dispatch, marks);
      }
      return true;
    }
    if (dispatch) {
      let tr = state.tr;
      canonicalSelectionRanges(state).forEach(({ from, to }) => {
        tr = tr.removeMark(from, to, markType);
      });
      dispatch(tr.scrollIntoView());
    }
    return true;
  };
  if (!RUN_FORMATTING_MARK_NAMES.has(type.name))
    return command;
  return withRunFormattingLock(command, (state) => {
    const formatting = marksToTextFormatting([
      documentMarkType(state, type).create()
    ]);
    const patch = Object.fromEntries(Object.keys(formatting).map((key) => [key, null]));
    return canonicalRunFormatting(state, patch);
  });
}
function isMarkActive(state, type, attrs) {
  const markType = documentMarkType(state, type);
  const { empty } = state.selection;
  if (empty) {
    const marks = state.storedMarks ?? state.selection.$from.marks();
    return marks.some((mark) => {
      if (mark.type !== markType) {
        return false;
      }
      if (!attrs) {
        return true;
      }
      return Object.entries(attrs).every(([key, value]) => mark.attrs[key] === value);
    });
  }
  let hasMark = false;
  canonicalSelectionRanges(state).forEach(({ from, to }) => {
    state.doc.nodesBetween(from, to, (node) => {
      if (node.isText && !(RUN_FORMATTING_MARK_NAMES.has(markType.name) && node.marks.some((mark) => mark.type.name === "footnoteRef"))) {
        const mark = markType.isInSet(node.marks);
        if (mark) {
          if (!attrs) {
            hasMark = true;
            return false;
          }
          const attrsMatch = Object.entries(attrs).every(([key, value]) => mark.attrs[key] === value);
          if (attrsMatch) {
            hasMark = true;
            return false;
          }
        }
      }
      return true;
    });
  });
  return hasMark;
}
function getMarkAttr(state, type, attr) {
  const markType = documentMarkType(state, type);
  const { empty, $from } = state.selection;
  if (empty) {
    const marks = state.storedMarks ?? $from.marks();
    for (const mark of marks) {
      if (mark.type === markType) {
        return mark.attrs[attr];
      }
    }
    return null;
  }
  let value = null;
  canonicalSelectionRanges(state).forEach(({ from, to }) => {
    state.doc.nodesBetween(from, to, (node) => {
      if (node.isText && value === null) {
        const mark = markType.isInSet(node.marks);
        if (mark) {
          value = mark.attrs[attr];
          return false;
        }
      }
      return value === null;
    });
  });
  return value;
}
var withDirectFontProvenance = (attrs, directFormatting) => {
  const directFontProperties = [];
  if (directFormatting?.fontFamily !== undefined) {
    directFontProperties.push("fontFamily");
  }
  if (directFormatting?.fontSize !== undefined) {
    directFontProperties.push("fontSize");
  }
  if (directFormatting?.color !== undefined) {
    directFontProperties.push("color");
  }
  if (directFontProperties.length === 0) {
    return attrs;
  }
  return { ...attrs, directFontProperties };
};
var COMPLEX_SCRIPT_MIRRORS = [
  { ordinary: "bold", complex: "boldCs" },
  { ordinary: "italic", complex: "italicCs" },
  { ordinary: "fontSize", complex: "fontSizeCs" }
];
var withComplexScriptAbsenceProvenance = (attrs, directFormatting) => {
  const absent = COMPLEX_SCRIPT_MIRRORS.filter(({ ordinary, complex }) => directFormatting?.[ordinary] !== undefined && directFormatting[complex] === undefined).map(({ complex }) => complex);
  if (absent.length === 0) {
    return attrs;
  }
  const existingAbsences = new Set(attrs?.complexScriptPropertyAbsences ?? []);
  for (const property of absent) {
    existingAbsences.add(property);
  }
  return {
    ...attrs,
    complexScriptPropertyAbsences: COMPLEX_SCRIPT_RUN_PROPERTY_KEYS.filter((property) => existingAbsences.has(property))
  };
};
function textFormattingToMarks(formatting, schema, options) {
  if (!formatting) {
    return [];
  }
  const createMark = options?.createMark ?? ((type, attrs) => schema.mark(type, attrs));
  const marks = [];
  const overrideFormatting = options ? options.overrideFormatting : formatting;
  let overrideAttrs;
  if (options?.authoredCarrier === "reconstruct") {
    overrideAttrs = buildRunFormattingOverrideAttrs(overrideFormatting, {
      type: "structural-only"
    });
  } else if (options) {
    overrideAttrs = buildRunFormattingOverrideAttrs(overrideFormatting, {
      type: "authored-baseline",
      formatting: options.directFormatting
    });
  } else {
    overrideAttrs = buildRunFormattingOverrideAttrs(overrideFormatting);
  }
  if (formatting.bold) {
    marks.push(createMark("bold"));
  }
  if (formatting.italic) {
    marks.push(createMark("italic"));
  }
  if (formatting.underline && formatting.underline.style !== "none") {
    marks.push(createMark("underline", {
      style: formatting.underline.style,
      color: formatting.underline.color
    }));
  }
  if (formatting.strike || formatting.doubleStrike) {
    marks.push(createMark("strike", {
      double: formatting.doubleStrike || false
    }));
  }
  if (formatting.color && !formatting.color.auto) {
    marks.push(createMark("textColor", {
      rgb: formatting.color.rgb,
      themeColor: formatting.color.themeColor,
      themeTint: formatting.color.themeTint,
      themeShade: formatting.color.themeShade
    }));
  }
  if (formatting.highlight && formatting.highlight !== "none") {
    marks.push(createMark("highlight", {
      color: formatting.highlight
    }));
  }
  const runShadingMarkAttrs = shadingToRunShadingAttrs(formatting.shading);
  if (runShadingMarkAttrs) {
    marks.push(createMark("runShading", runShadingMarkAttrs));
  }
  if (formatting.fontSize) {
    marks.push(createMark("fontSize", {
      size: formatting.fontSize
    }));
  }
  if (formatting.fontFamily) {
    marks.push(createMark("fontFamily", {
      ascii: formatting.fontFamily.ascii,
      hAnsi: formatting.fontFamily.hAnsi,
      eastAsia: formatting.fontFamily.eastAsia,
      cs: formatting.fontFamily.cs,
      hint: formatting.fontFamily.hint,
      asciiTheme: formatting.fontFamily.asciiTheme,
      hAnsiTheme: formatting.fontFamily.hAnsiTheme,
      eastAsiaTheme: formatting.fontFamily.eastAsiaTheme,
      csTheme: formatting.fontFamily.csTheme
    }));
  }
  if (formatting.language) {
    marks.push(createMark("language", formatting.language));
  }
  if (formatting.vertAlign === "superscript") {
    marks.push(createMark("superscript"));
  } else if (formatting.vertAlign === "subscript") {
    marks.push(createMark("subscript"));
  }
  if (formatting.allCaps) {
    marks.push(createMark("allCaps"));
  }
  if (formatting.smallCaps) {
    marks.push(createMark("smallCaps"));
  }
  const spacing = typeof formatting.spacing === "number" ? formatting.spacing : null;
  const position = typeof formatting.position === "number" ? formatting.position : null;
  const scale = normalizeHorizontalScalePercent(formatting.scale) ?? null;
  const kerning = typeof formatting.kerning === "number" ? formatting.kerning : null;
  if (spacing !== null || position !== null || scale !== null || kerning !== null) {
    marks.push(createMark("characterSpacing", {
      spacing,
      position,
      scale,
      kerning
    }));
  }
  if (formatting.hidden === true) {
    marks.push(createMark("hidden"));
  }
  if (formatting.emboss) {
    marks.push(createMark("emboss"));
  }
  if (formatting.imprint) {
    marks.push(createMark("imprint"));
  }
  if (formatting.shadow) {
    marks.push(createMark("textShadow"));
  }
  if (formatting.emphasisMark && formatting.emphasisMark !== "none") {
    marks.push(createMark("emphasisMark", { type: formatting.emphasisMark }));
  }
  if (formatting.outline) {
    marks.push(createMark("textOutline"));
  }
  if (formatting.rtl) {
    marks.push(createMark("rtl"));
  }
  if (formatting.effect && formatting.effect !== "none") {
    marks.push(createMark("textEffect", { effect: formatting.effect }));
  }
  let provenanceAttrs = withDirectFontProvenance(overrideAttrs, options?.directFormatting);
  if (options?.authoredCarrier === "preserve") {
    provenanceAttrs = withComplexScriptAbsenceProvenance(provenanceAttrs, options.directFormatting);
  }
  if (overrideAttrs) {
    marks.unshift(createMark("runFormattingOverride", provenanceAttrs));
  } else if (provenanceAttrs) {
    marks.push(createMark("runFormattingOverride", provenanceAttrs));
  }
  return marks;
}
var withCaretWord = (doc, ranges) => {
  const [caret] = ranges;
  if (ranges.length !== 1 || caret === undefined || caret.from !== caret.to)
    return ranges;
  const word = caretWordAround(doc, caret.from);
  return word === null ? ranges : [word];
};
var clearFormattingCommand = (state, dispatch) => {
  if (!dispatch)
    return true;
  let tr = state.tr;
  withCaretWord(state.doc, canonicalSelectionRanges(state)).forEach(({ from, to }) => {
    state.doc.nodesBetween(from, to, (node, pos) => {
      if (node.isText && node.marks.length > 0) {
        const start = Math.max(from, pos);
        const end = Math.min(to, pos + node.nodeSize);
        for (const mark of node.marks) {
          if (RUN_FORMATTING_MARK_NAMES.has(mark.type.name)) {
            tr = tr.removeMark(start, end, mark.type);
          }
        }
      }
    });
  });
  if (!state.selection.empty) {
    dispatch(tr.scrollIntoView());
    return true;
  }
  tr = saveStoredMarksToParagraph(state, tr, []);
  tr.setStoredMarks([]);
  dispatch(tr);
  return true;
};
var clearFormatting = withRunFormattingLock(clearFormattingCommand, (state) => withCaretWord(state.doc, canonicalSelectionRanges(state)).flatMap(({ from, to }) => selectRunFormattingCarrierRepresentations({
  doc: state.doc,
  from,
  to
}).map((representation) => ({
  type: "formatRun",
  from: representation.from,
  to: representation.to,
  patch: Object.fromEntries(Object.keys(marksToTextFormatting(representation.node.marks)).map((key) => [key, null]))
}))));
function createSetMarkCommand(markType, attrs) {
  return setMark(markType, attrs ?? {});
}
function createRemoveMarkCommand(markType) {
  return removeMark(markType);
}
export {
  canonicalSetMarkFormatting,
  clearFontSizeForAllScripts,
  clearFormatting,
  createRemoveMarkCommand,
  createSetMarkCommand,
  getMarkAttr,
  isMarkActive,
  marksToTextFormatting,
  removeMark,
  setFontSizeForAllScripts,
  setMark,
  textFormattingToMarks,
  toggleDocumentMark,
  toggleMarkForAllScripts,
  toggleUnderlineMark,
  withRunFormattingLock
};
