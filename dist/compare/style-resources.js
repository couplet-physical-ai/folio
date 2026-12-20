// src/compare/style-resources.ts
import {
  paragraphNumberingReference,
  paragraphSpacingExplicit
} from "@stll/docx-core/model";
import { resolveEastAsiaThemeFont } from "../layout-bridge/convert/textFormattingConversion.js";
import { WORD_UNSPECIFIED_FONT_SIZE } from "../layout-bridge/convert/wordFontSize.js";
import {
  createStyleResolver
} from "../prosemirror/styles/styleResolver.js";
import { writableCopy } from "../types/documentModel.js";
import { canonicalJson } from "../utils/canonicalJson.js";
import { resolveColorToHex } from "../utils/colorResolver.js";
import { resolveThemeFont } from "../utils/fontResolver.js";
var describeStyleRefusal = (refusal) => {
  switch (refusal.type) {
    case "numbering-style":
      return "a numbering style has no materialized form";
    case "theme-paragraph-formatting":
      return `paragraph property ${refusal.property} names the theme`;
    case "unresolved-theme-color":
      return `the theme defines no ${refusal.property} colour it names`;
    case "unresolved-theme-font":
      return `the theme defines no ${refusal.slot} font for ${refusal.themeRef}`;
    case "divergent-east-asian-theme-font":
      return `the theme's script and layout fonts differ for ${refusal.themeRef}`;
    case "unstated-property":
      return refusal.property === null ? `its ${refusal.layer} formatting is present on one side only` : `${refusal.layer} property ${refusal.property} resolves differently in the base`;
    default: {
      const unhandled = refusal;
      return unhandled;
    }
  }
};
var styleDependencies = ({
  basedOn,
  link,
  next
}) => [basedOn, link, next].filter((styleId) => styleId !== undefined);
var styleClosureNumberingReferences = (styles, referencedStyleIds) => {
  const definitions = new Map(styles?.styles.map((style) => [style.styleId, style]));
  const pending = [...referencedStyleIds];
  const seen = new Set;
  const references = [];
  while (pending.length > 0) {
    const id = pending.pop();
    if (id === undefined || seen.has(id))
      continue;
    seen.add(id);
    const style = definitions.get(id);
    if (style === undefined)
      continue;
    const numbering = style.pPr?.numPr;
    if (numbering?.kind === "reference") {
      references.push({ numId: numbering.numId, level: numbering.ilvl ?? 0 });
    }
    pending.push(...styleDependencies(style));
  }
  return references;
};
var themesMatch = (sourceTheme, destinationTheme) => canonicalJson(sourceTheme) === canonicalJson(destinationTheme);
var hasThemeReference = (value) => {
  if (Array.isArray(value))
    return value.some(hasThemeReference);
  if (typeof value !== "object" || value === null)
    return false;
  return Object.entries(value).some(([key, nested]) => key.toLowerCase().includes("theme") || hasThemeReference(nested));
};
var materializeThemeColor = (color, theme) => {
  if (!color || !color.themeColor)
    return color;
  const rgb = resolveColorToHex(color, theme);
  if (!rgb)
    return;
  const {
    themeColor: _themeColor,
    themeTint: _themeTint,
    themeShade: _themeShade,
    ...plain
  } = color;
  return { ...plain, rgb };
};
var materializeThemeShading = (shading, theme) => {
  const color = materializeThemeColor(shading.color, theme);
  const fill = materializeThemeColor(shading.fill, theme);
  if (shading.color?.themeColor && !color || shading.fill?.themeColor && !fill)
    return;
  return { ...shading, ...color && { color }, ...fill && { fill } };
};
var languageForThemeFontSlot = ({
  formatting,
  slot
}) => {
  if (slot === "eastAsia")
    return formatting.language?.eastAsia ?? formatting.language?.val;
  if (slot === "cs")
    return formatting.language?.bidi ?? formatting.language?.val;
  return formatting.language?.val;
};
var scriptForLanguage = (language) => {
  if (!language || typeof Intl.Locale !== "function")
    return;
  try {
    return new Intl.Locale(language).maximize().script;
  } catch {
    return;
  }
};
var resolveThemeFontForFormatting = ({
  formatting,
  slot,
  theme,
  themeRef
}) => {
  const script = scriptForLanguage(languageForThemeFontSlot({ formatting, slot }));
  const themeFont = themeRef.toLowerCase().startsWith("major") ? theme?.fontScheme?.majorFont : theme?.fontScheme?.minorFont;
  const scriptFont = script ? themeFont?.fonts?.[script] : undefined;
  return scriptFont || resolveThemeFont(themeRef, theme?.fontScheme);
};
var THEME_FONT_SLOTS = [
  ["ascii", "asciiTheme"],
  ["hAnsi", "hAnsiTheme"],
  ["eastAsia", "eastAsiaTheme"],
  ["cs", "csTheme"]
];
var withStatedFont = (fontFamily, slot, font) => {
  switch (slot) {
    case "ascii": {
      const { asciiTheme: _reference, ...stated } = fontFamily;
      return { ...stated, ascii: font };
    }
    case "hAnsi": {
      const { hAnsiTheme: _reference, ...stated } = fontFamily;
      return { ...stated, hAnsi: font };
    }
    case "eastAsia": {
      const { eastAsiaTheme: _reference, ...stated } = fontFamily;
      return { ...stated, eastAsia: font };
    }
    case "cs": {
      const { csTheme: _reference, ...stated } = fontFamily;
      return { ...stated, cs: font };
    }
    default: {
      const unhandled = slot;
      return unhandled;
    }
  }
};
var materializeThemeTextFormatting = ({
  formatting,
  theme,
  counterpartTheme,
  materializeThemeReferences
}) => {
  if (!formatting)
    return { status: "ok", formatting };
  if (!materializeThemeReferences)
    return { status: "ok", formatting };
  const shading = formatting.shading && materializeThemeShading(formatting.shading, theme);
  if (formatting.shading && !shading) {
    return {
      status: "unalignable",
      refusal: { type: "unresolved-theme-color", property: "shading" }
    };
  }
  const color = materializeThemeColor(formatting.color, theme);
  if (formatting.color?.themeColor && !color) {
    return {
      status: "unalignable",
      refusal: { type: "unresolved-theme-color", property: "color" }
    };
  }
  const underlineColor = materializeThemeColor(formatting.underline?.color, theme);
  if (formatting.underline?.color?.themeColor && !underlineColor) {
    return {
      status: "unalignable",
      refusal: { type: "unresolved-theme-color", property: "underline" }
    };
  }
  let fontFamily = formatting.fontFamily ? writableCopy(formatting.fontFamily) : undefined;
  for (const [slot, themeKey] of THEME_FONT_SLOTS) {
    const themeRef = fontFamily?.[themeKey];
    if (!fontFamily || !themeRef)
      continue;
    const resolved = resolveThemeFontForFormatting({
      formatting,
      slot,
      theme,
      themeRef
    });
    const counterpart = resolveThemeFontForFormatting({
      formatting,
      slot,
      theme: counterpartTheme,
      themeRef
    });
    const sourceLayoutFont = slot === "eastAsia" ? resolveEastAsiaThemeFont(fontFamily, theme) : resolved;
    const destinationLayoutFont = slot === "eastAsia" ? resolveEastAsiaThemeFont(fontFamily, counterpartTheme) : counterpart;
    if (resolved === counterpart && sourceLayoutFont === destinationLayoutFont)
      continue;
    if (!resolved) {
      return {
        status: "unalignable",
        refusal: { type: "unresolved-theme-font", slot, themeRef }
      };
    }
    if (sourceLayoutFont !== resolved) {
      return {
        status: "unalignable",
        refusal: { type: "divergent-east-asian-theme-font", themeRef }
      };
    }
    fontFamily = withStatedFont(fontFamily, slot, resolved);
  }
  return {
    status: "ok",
    formatting: {
      ...formatting,
      ...formatting.color && color && { color },
      ...shading && { shading },
      ...formatting.underline && {
        underline: {
          ...formatting.underline,
          ...underlineColor && { color: underlineColor }
        }
      },
      ...fontFamily && { fontFamily }
    }
  };
};
var themeParagraphRefusal = (formatting) => {
  const property = Object.entries(formatting ?? {}).find(([key, value]) => key.toLowerCase().includes("theme") || hasThemeReference(value))?.[0];
  return property === undefined ? null : {
    status: "unalignable",
    refusal: { type: "theme-paragraph-formatting", property }
  };
};
var PARAGRAPH_BORDER_SIDES = [
  "top",
  "bottom",
  "left",
  "right",
  "between",
  "bar"
];
var materializeThemeParagraphFormatting = ({
  formatting,
  theme,
  materializeThemeReferences
}) => {
  if (!formatting || !materializeThemeReferences) {
    return { status: "ok", formatting };
  }
  const { borders } = formatting;
  let materialized = formatting;
  if (borders) {
    const sides = writableCopy(borders);
    for (const side of PARAGRAPH_BORDER_SIDES) {
      const border = sides[side];
      if (!border?.color?.themeColor)
        continue;
      const color = materializeThemeColor(border.color, theme);
      if (!color) {
        return {
          status: "unalignable",
          refusal: { type: "unresolved-theme-color", property: "border" }
        };
      }
      sides[side] = { ...border, color: writableCopy(color) };
    }
    materialized = { ...formatting, borders: sides };
  }
  if (formatting.shading) {
    const shading = materializeThemeShading(formatting.shading, theme);
    if (!shading) {
      return {
        status: "unalignable",
        refusal: { type: "unresolved-theme-color", property: "shading" }
      };
    }
    materialized = { ...materialized, shading };
  }
  return themeParagraphRefusal(materialized) ?? {
    status: "ok",
    formatting: materialized
  };
};
var styleLayersOf = ({
  resolver,
  styleId,
  type
}) => {
  switch (type) {
    case "paragraph":
    case "numbering":
      return resolver.resolveParagraphStyle(styleId);
    case "character": {
      const runFormatting = resolver.getStyle(styleId)?.rPr;
      return runFormatting ? { runFormatting } : {};
    }
    case "table": {
      const style = resolver.getStyle(styleId);
      return {
        ...style?.pPr && { paragraphFormatting: style.pPr },
        ...style?.rPr && { runFormatting: style.rPr }
      };
    }
    default: {
      const unhandled = type;
      return unhandled;
    }
  }
};
var materializeEffectiveStyle = ({
  style,
  styles,
  destinationStyles,
  theme,
  destinationTheme,
  materializeThemeReferences
}) => {
  if (style.type === "numbering") {
    return { status: "unalignable", refusal: { type: "numbering-style" } };
  }
  const resolved = styleLayersOf({
    resolver: createStyleResolver(styles),
    styleId: style.styleId,
    type: style.type
  });
  const paragraphFormatting = materializeThemeParagraphFormatting({
    formatting: resolved.paragraphFormatting,
    theme,
    materializeThemeReferences
  });
  if (paragraphFormatting.status === "unalignable")
    return paragraphFormatting;
  const runFormatting = materializeThemeTextFormatting({
    formatting: resolved.runFormatting,
    theme,
    counterpartTheme: destinationTheme,
    materializeThemeReferences
  });
  if (runFormatting.status === "unalignable")
    return runFormatting;
  const conditionalStyles = [];
  for (const conditional of style.tblStylePr ?? []) {
    const conditionalParagraphFormatting = materializeThemeParagraphFormatting({
      formatting: conditional.pPr,
      theme,
      materializeThemeReferences
    });
    if (conditionalParagraphFormatting.status === "unalignable")
      return conditionalParagraphFormatting;
    const conditionalRunFormatting = materializeThemeTextFormatting({
      formatting: conditional.rPr,
      theme,
      counterpartTheme: destinationTheme,
      materializeThemeReferences
    });
    if (conditionalRunFormatting.status === "unalignable")
      return conditionalRunFormatting;
    conditionalStyles.push({
      ...conditional,
      ...conditionalParagraphFormatting.formatting && {
        pPr: conditionalParagraphFormatting.formatting
      },
      ...conditionalRunFormatting.formatting && {
        rPr: conditionalRunFormatting.formatting
      }
    });
  }
  const { basedOn: _basedOn, ...independent } = style;
  const paragraphLevel = style.type === "paragraph" || style.type === "table";
  return {
    status: "ok",
    style: {
      ...writableCopy({
        ...independent,
        ...style.tblStylePr && { tblStylePr: conditionalStyles }
      }),
      ...formattingWithResets({
        source: {
          paragraph: paragraphLevel ? paragraphFormatting.formatting : undefined,
          run: runFormatting.formatting
        },
        destination: resetBaseOf({ style, destinationStyles })
      })
    }
  };
};
var PARAGRAPH_RESETS = {
  alignment: null,
  bidi: (formatting) => {
    formatting.bidi = false;
  },
  kinsoku: null,
  autoSpaceDE: (formatting) => {
    formatting.autoSpaceDE = true;
  },
  autoSpaceDN: (formatting) => {
    formatting.autoSpaceDN = true;
  },
  overflowPunctuation: null,
  spaceBefore: (formatting) => {
    formatting.spaceBefore = 0;
  },
  spaceAfter: (formatting) => {
    formatting.spaceAfter = 0;
  },
  lineSpacing: (formatting) => {
    formatting.lineSpacing = 240;
  },
  lineSpacingRule: (formatting) => {
    formatting.lineSpacingRule = "auto";
  },
  snapToGrid: (formatting) => {
    formatting.snapToGrid = true;
  },
  beforeAutospacing: (formatting) => {
    formatting.beforeAutospacing = false;
  },
  afterAutospacing: (formatting) => {
    formatting.afterAutospacing = false;
  },
  spacingExplicit: null,
  spacingPreservedAttributes: null,
  indentLeft: (formatting) => {
    formatting.indentLeft = 0;
  },
  indentRight: (formatting) => {
    formatting.indentRight = 0;
  },
  indentFirstLine: (formatting) => {
    formatting.indentFirstLine = 0;
    formatting.hangingIndent = false;
  },
  hangingIndent: (formatting) => {
    formatting.hangingIndent = false;
  },
  indentPreservedAttributes: null,
  borders: null,
  shading: null,
  tabs: null,
  keepNext: (formatting) => {
    formatting.keepNext = false;
  },
  keepLines: (formatting) => {
    formatting.keepLines = false;
  },
  widowControl: null,
  pageBreakBefore: (formatting) => {
    formatting.pageBreakBefore = false;
  },
  contextualSpacing: (formatting) => {
    formatting.contextualSpacing = false;
  },
  numPr: null,
  numPrFromStyle: null,
  numberingStyleIndentOverrides: null,
  numberingChangeXml: null,
  numberingInsertionXml: null,
  outlineLevel: null,
  styleId: null,
  frame: null,
  suppressLineNumbers: (formatting) => {
    formatting.suppressLineNumbers = false;
  },
  suppressAutoHyphens: (formatting) => {
    formatting.suppressAutoHyphens = false;
  },
  runProperties: null,
  runInWithNext: null,
  preserved: null
};
var UNSPECIFIED_HALF_POINTS = WORD_UNSPECIFIED_FONT_SIZE * 2;
var RUN_RESETS = {
  bold: null,
  boldCs: null,
  italic: null,
  italicCs: null,
  underline: (formatting) => {
    formatting.underline = { style: "none" };
  },
  strike: null,
  doubleStrike: null,
  vertAlign: (formatting) => {
    formatting.vertAlign = "baseline";
  },
  smallCaps: null,
  allCaps: null,
  hidden: null,
  noProof: (formatting) => {
    formatting.noProof = false;
  },
  color: null,
  highlight: (formatting) => {
    formatting.highlight = "none";
  },
  shading: null,
  fontSize: (formatting) => {
    formatting.fontSize = UNSPECIFIED_HALF_POINTS;
  },
  fontSizeCs: (formatting) => {
    if ((formatting.fontSize ?? UNSPECIFIED_HALF_POINTS) === UNSPECIFIED_HALF_POINTS)
      formatting.fontSizeCs = UNSPECIFIED_HALF_POINTS;
  },
  fontFamily: null,
  language: null,
  spacing: (formatting) => {
    formatting.spacing = 0;
  },
  position: (formatting) => {
    formatting.position = 0;
  },
  scale: (formatting) => {
    formatting.scale = 100;
  },
  kerning: (formatting) => {
    formatting.kerning = 0;
  },
  effect: null,
  emphasisMark: null,
  emboss: null,
  imprint: null,
  outline: null,
  shadow: null,
  rtl: (formatting) => {
    formatting.rtl = false;
  },
  cs: (formatting) => {
    formatting.cs = false;
  },
  styleId: null,
  preserved: null
};
var stateResets = ({
  formatting,
  resets,
  lacks
}) => {
  const isField = (key) => key in resets;
  for (const key of Object.keys(resets).filter(isField)) {
    const reset = resets[key];
    if (reset !== null && lacks(key))
      reset(formatting);
  }
};
var resetBaseOf = ({
  style,
  destinationStyles
}) => style.type === "paragraph" ? {
  paragraph: destinationStyles.docDefaults?.pPr,
  run: destinationStyles.docDefaults?.rPr
} : { paragraph: undefined, run: undefined };
var formattingWithResets = ({
  source,
  destination
}) => {
  const paragraphFormatting = writableCopy(source.paragraph ?? {});
  stateResets({
    formatting: paragraphFormatting,
    resets: PARAGRAPH_RESETS,
    lacks: (key) => source.paragraph?.[key] === undefined && destination.paragraph?.[key] !== undefined
  });
  if (paragraphFormatting.indentFirstLine !== undefined)
    paragraphFormatting.hangingIndent ??= false;
  const spacingExplicit = paragraphSpacingExplicit(paragraphFormatting);
  if (spacingExplicit === undefined)
    delete paragraphFormatting.spacingExplicit;
  else
    paragraphFormatting.spacingExplicit = spacingExplicit;
  const textFormatting = writableCopy(source.run ?? {});
  stateResets({
    formatting: textFormatting,
    resets: RUN_RESETS,
    lacks: (key) => source.run?.[key] === undefined && destination.run?.[key] !== undefined
  });
  return {
    ...(source.paragraph !== undefined || Object.keys(paragraphFormatting).length > 0) && {
      pPr: paragraphFormatting
    },
    ...(source.run !== undefined || Object.keys(textFormatting).length > 0) && { rPr: textFormatting }
  };
};
var materializeEffectiveDefaultParagraphStyle = ({
  styles,
  destinationStyles,
  theme,
  destinationTheme,
  styleId,
  materializeThemeReferences
}) => {
  const resolved = createStyleResolver(styles).resolveParagraphStyle(undefined);
  const destinationResolved = createStyleResolver(destinationStyles).resolveParagraphStyle(undefined);
  const paragraphFormatting = materializeThemeParagraphFormatting({
    formatting: resolved.paragraphFormatting,
    theme,
    materializeThemeReferences
  });
  if (paragraphFormatting.status === "unalignable")
    return paragraphFormatting;
  const runFormatting = materializeThemeTextFormatting({
    formatting: resolved.runFormatting,
    theme,
    counterpartTheme: destinationTheme,
    materializeThemeReferences
  });
  if (runFormatting.status === "unalignable")
    return runFormatting;
  return {
    status: "ok",
    style: {
      styleId,
      type: "paragraph",
      ...formattingWithResets({
        source: {
          paragraph: paragraphFormatting.formatting,
          run: runFormatting.formatting
        },
        destination: {
          paragraph: destinationResolved.paragraphFormatting,
          run: destinationResolved.runFormatting
        }
      })
    }
  };
};
var effectiveDefaultParagraphFormattingMatches = ({
  sourceStyles,
  destinationStyles,
  sourceTheme,
  destinationTheme,
  materializeThemeReferences
}) => {
  const sourceResolved = createStyleResolver(sourceStyles).resolveParagraphStyle(undefined);
  const destinationResolved = createStyleResolver(destinationStyles).resolveParagraphStyle(undefined);
  const sourceRunFormatting = materializeThemeTextFormatting({
    formatting: sourceResolved.runFormatting,
    theme: sourceTheme,
    counterpartTheme: destinationTheme,
    materializeThemeReferences
  });
  const destinationRunFormatting = materializeThemeTextFormatting({
    formatting: destinationResolved.runFormatting,
    theme: destinationTheme,
    counterpartTheme: sourceTheme,
    materializeThemeReferences
  });
  const sourceParagraphFormatting = materializeThemeParagraphFormatting({
    formatting: sourceResolved.paragraphFormatting,
    theme: sourceTheme,
    materializeThemeReferences
  });
  const destinationParagraphFormatting = materializeThemeParagraphFormatting({
    formatting: destinationResolved.paragraphFormatting,
    theme: destinationTheme,
    materializeThemeReferences
  });
  if (sourceRunFormatting.status === "unalignable" || destinationRunFormatting.status === "unalignable" || sourceParagraphFormatting.status === "unalignable" || destinationParagraphFormatting.status === "unalignable") {
    return false;
  }
  return canonicalJson({
    pPr: sourceParagraphFormatting.formatting,
    rPr: sourceRunFormatting.formatting
  }) === canonicalJson({
    pPr: destinationParagraphFormatting.formatting,
    rPr: destinationRunFormatting.formatting
  });
};
var differingProperty = (expected, actual) => {
  for (const [layer, key] of [
    ["paragraph", "pPr"],
    ["run", "rPr"]
  ]) {
    const left = expected[key] ?? {};
    const right = actual[key] ?? {};
    const property = [...new Set([...Object.keys(left), ...Object.keys(right)])].toSorted().find((name) => canonicalJson(left[name]) !== canonicalJson(right[name]));
    if (property !== undefined) {
      return { type: "unstated-property", layer, property };
    }
    if (canonicalJson(expected[key]) !== canonicalJson(actual[key])) {
      return { type: "unstated-property", layer, property: null };
    }
  }
  return null;
};
var nextAvailableStyleAlias = ({
  taken,
  sequence
}) => {
  let candidate = `FolioImportedStyle${sequence}`;
  let suffix = sequence;
  while (taken.has(candidate)) {
    suffix += 1;
    candidate = `FolioImportedStyle${suffix}`;
  }
  return candidate;
};
var remapImportedStyle = ({
  style,
  styleIdMap,
  isolatedDefaultStyleIds
}) => {
  const { default: _default, ...withoutDefault } = style;
  return {
    ...isolatedDefaultStyleIds.has(style.styleId) ? withoutDefault : style,
    styleId: styleIdMap.get(style.styleId) ?? style.styleId,
    ...style.basedOn !== undefined && {
      basedOn: styleIdMap.get(style.basedOn) ?? style.basedOn
    },
    ...style.link !== undefined && {
      link: styleIdMap.get(style.link) ?? style.link
    },
    ...style.next !== undefined && {
      next: styleIdMap.get(style.next) ?? style.next
    }
  };
};
var importReferencedStyleDefinitions = ({
  sourceStyles: originalSourceStyles,
  destinationStyles,
  sourceTheme,
  destinationTheme,
  referencedStyleIds,
  reservedStyleIds = [],
  materializeDefaultParagraphStyle = false,
  numberingReferenceMap
}) => {
  const sourceStyles = originalSourceStyles && numberingReferenceMap && numberingReferenceMap.size > 0 ? {
    ...originalSourceStyles,
    styles: originalSourceStyles.styles.map((style) => {
      const numbering = style.pPr?.numPr;
      const numId = numbering?.kind === "reference" ? numberingReferenceMap.get(numbering.numId) : undefined;
      if (numId === undefined || numbering?.kind !== "reference")
        return style;
      return {
        ...style,
        pPr: {
          ...style.pPr,
          numPr: paragraphNumberingReference({
            numId,
            ...numbering.ilvl !== undefined && { ilvl: numbering.ilvl }
          })
        }
      };
    })
  } : originalSourceStyles;
  const requested = [...new Set(referencedStyleIds)].toSorted();
  if (requested.length === 0 && !materializeDefaultParagraphStyle) {
    return {
      status: "unchanged",
      styles: destinationStyles,
      styleIdMap: new Map,
      importedStyleIds: []
    };
  }
  if (requested.length === 0 && !sourceStyles && !destinationStyles) {
    return {
      status: "unchanged",
      styles: destinationStyles,
      styleIdMap: new Map,
      importedStyleIds: []
    };
  }
  if (!sourceStyles) {
    return {
      status: "unalignable",
      detail: "the target has no style definitions"
    };
  }
  if (!destinationStyles) {
    return {
      status: "unalignable",
      detail: "the base has no style definitions"
    };
  }
  const sourceById = new Map(sourceStyles.styles.map((style) => [style.styleId, style]));
  const destinationById = new Map(destinationStyles.styles.map((style) => [style.styleId, style]));
  const reserved = new Set(reservedStyleIds);
  const required = new Set;
  const pending = [...requested];
  while (pending.length > 0) {
    const styleId = pending.pop();
    if (!styleId || required.has(styleId)) {
      continue;
    }
    const source = sourceById.get(styleId);
    if (!source) {
      return {
        status: "unalignable",
        detail: `referenced target style ${styleId} is missing`
      };
    }
    required.add(styleId);
    pending.push(...styleDependencies(source));
  }
  const imported = [...required].toSorted();
  const taken = new Set([
    ...sourceById.keys(),
    ...destinationById.keys(),
    ...reserved
  ]);
  const styleIdMap = new Map;
  const isolatedDefaultStyleIds = new Set;
  let aliasSequence = 1;
  for (const styleId of imported) {
    const source = sourceById.get(styleId);
    const destination = destinationById.get(styleId);
    if (!source) {
      return {
        status: "unalignable",
        detail: `referenced target style ${styleId} is missing`
      };
    }
    const conflictsWithBase = destination !== undefined && canonicalJson(source) !== canonicalJson(destination);
    if (conflictsWithBase || !destination && (reserved.has(styleId) || source.default)) {
      const alias = nextAvailableStyleAlias({ taken, sequence: aliasSequence });
      aliasSequence += 1;
      taken.add(alias);
      styleIdMap.set(styleId, alias);
      if (source.default)
        isolatedDefaultStyleIds.add(styleId);
      continue;
    }
    styleIdMap.set(styleId, styleId);
  }
  const contextMatches = canonicalJson(sourceStyles.docDefaults) === canonicalJson(destinationStyles.docDefaults) && themesMatch(sourceTheme, destinationTheme);
  const materializeThemeReferences = !themesMatch(sourceTheme, destinationTheme);
  const additions = sourceStyles.styles.filter(({ styleId }) => required.has(styleId) && (!destinationById.has(styleId) || styleIdMap.get(styleId) !== styleId));
  const needsDefaultParagraphStyle = materializeDefaultParagraphStyle && !effectiveDefaultParagraphFormattingMatches({
    sourceStyles,
    destinationStyles,
    sourceTheme,
    destinationTheme,
    materializeThemeReferences
  });
  if (contextMatches && !needsDefaultParagraphStyle) {
    if (additions.length === 0) {
      return {
        status: "unchanged",
        styles: destinationStyles,
        styleIdMap,
        importedStyleIds: []
      };
    }
    return {
      status: "imported",
      styles: {
        ...destinationStyles,
        styles: [
          ...destinationStyles.styles,
          ...additions.map((style) => remapImportedStyle({ style, styleIdMap, isolatedDefaultStyleIds }))
        ]
      },
      styleIdMap,
      importedStyleIds: additions.map(({ styleId }) => styleId)
    };
  }
  const materializedStyles = [];
  for (const style of additions) {
    if (contextMatches) {
      materializedStyles.push(remapImportedStyle({ style, styleIdMap, isolatedDefaultStyleIds }));
      continue;
    }
    const result = materializeEffectiveStyle({
      style,
      styles: sourceStyles,
      destinationStyles,
      theme: sourceTheme,
      destinationTheme,
      materializeThemeReferences
    });
    if (result.status === "unalignable") {
      return {
        status: "unalignable",
        detail: `referenced style ${style.styleId} has formatting that cannot be materialized: ${describeStyleRefusal(result.refusal)}`
      };
    }
    materializedStyles.push(remapImportedStyle({
      style: result.style,
      styleIdMap,
      isolatedDefaultStyleIds
    }));
  }
  let defaultParagraphStyleId;
  let materializedDefaultParagraphStyle;
  if (needsDefaultParagraphStyle) {
    defaultParagraphStyleId = nextAvailableStyleAlias({
      taken,
      sequence: aliasSequence
    });
    const result = materializeEffectiveDefaultParagraphStyle({
      styles: sourceStyles,
      destinationStyles,
      theme: sourceTheme,
      destinationTheme,
      styleId: defaultParagraphStyleId,
      materializeThemeReferences
    });
    if (result.status === "unalignable") {
      return {
        status: "unalignable",
        detail: `default paragraph formatting cannot be isolated from the base formatting context: ${describeStyleRefusal(result.refusal)}`
      };
    }
    materializedDefaultParagraphStyle = result.style;
    materializedStyles.push(result.style);
  }
  if (materializedStyles.length === 0) {
    return {
      status: "unchanged",
      styles: destinationStyles,
      styleIdMap,
      importedStyleIds: []
    };
  }
  const candidateStyles = {
    ...destinationStyles,
    styles: [...destinationStyles.styles, ...materializedStyles]
  };
  const sourceResolver = createStyleResolver(sourceStyles);
  const candidateResolver = createStyleResolver(candidateStyles);
  for (const style of additions) {
    const candidateStyleId = styleIdMap.get(style.styleId) ?? style.styleId;
    const sourceResolved = styleLayersOf({
      resolver: sourceResolver,
      styleId: style.styleId,
      type: style.type
    });
    const candidateResolved = styleLayersOf({
      resolver: candidateResolver,
      styleId: candidateStyleId,
      type: style.type
    });
    const sourceRunFormatting = materializeThemeTextFormatting({
      formatting: sourceResolved.runFormatting,
      theme: sourceTheme,
      counterpartTheme: destinationTheme,
      materializeThemeReferences
    });
    const candidateRunFormatting = materializeThemeTextFormatting({
      formatting: candidateResolved.runFormatting,
      theme: destinationTheme,
      counterpartTheme: sourceTheme,
      materializeThemeReferences
    });
    const refuse = (refusal) => ({
      status: "unalignable",
      detail: `referenced style ${style.styleId} differs after materializing its formatting: ${describeStyleRefusal(refusal)}`
    });
    if (sourceRunFormatting.status === "unalignable") {
      return refuse(sourceRunFormatting.refusal);
    }
    if (candidateRunFormatting.status === "unalignable") {
      return refuse(candidateRunFormatting.refusal);
    }
    const sourceParagraphFormatting = materializeThemeParagraphFormatting({
      formatting: sourceResolved.paragraphFormatting,
      theme: sourceTheme,
      materializeThemeReferences
    });
    if (sourceParagraphFormatting.status === "unalignable") {
      return refuse(sourceParagraphFormatting.refusal);
    }
    const candidateParagraphFormatting = materializeThemeParagraphFormatting({
      formatting: candidateResolved.paragraphFormatting,
      theme: destinationTheme,
      materializeThemeReferences
    });
    if (candidateParagraphFormatting.status === "unalignable") {
      return refuse(candidateParagraphFormatting.refusal);
    }
    const source = {
      paragraph: sourceParagraphFormatting.formatting,
      run: sourceRunFormatting.formatting
    };
    const expected = contextMatches ? { pPr: source.paragraph, rPr: source.run } : formattingWithResets({
      source,
      destination: resetBaseOf({ style, destinationStyles })
    });
    const differing = differingProperty(expected, {
      pPr: candidateParagraphFormatting.formatting,
      rPr: candidateRunFormatting.formatting
    });
    if (differing)
      return refuse(differing);
  }
  if (defaultParagraphStyleId !== undefined) {
    const sourceResolved = {
      paragraphFormatting: materializedDefaultParagraphStyle?.pPr,
      runFormatting: materializedDefaultParagraphStyle?.rPr
    };
    const candidateResolved = candidateResolver.resolveParagraphStyle(defaultParagraphStyleId);
    const sourceRunFormatting = {
      status: "ok",
      formatting: sourceResolved.runFormatting
    };
    const candidateRunFormatting = materializeThemeTextFormatting({
      formatting: candidateResolved.runFormatting,
      theme: destinationTheme,
      counterpartTheme: sourceTheme,
      materializeThemeReferences
    });
    const refuse = (refusal) => ({
      status: "unalignable",
      detail: `default paragraph formatting cannot be isolated from the base formatting context: ${describeStyleRefusal(refusal)}`
    });
    if (candidateRunFormatting.status === "unalignable") {
      return refuse(candidateRunFormatting.refusal);
    }
    const candidateParagraphFormatting = materializeThemeParagraphFormatting({
      formatting: candidateResolved.paragraphFormatting,
      theme: destinationTheme,
      materializeThemeReferences
    });
    if (candidateParagraphFormatting.status === "unalignable") {
      return refuse(candidateParagraphFormatting.refusal);
    }
    const differing = differingProperty({
      pPr: sourceResolved.paragraphFormatting,
      rPr: sourceRunFormatting.formatting
    }, {
      pPr: candidateParagraphFormatting.formatting,
      rPr: candidateRunFormatting.formatting
    });
    if (differing)
      return refuse(differing);
  }
  return {
    status: "imported",
    styles: candidateStyles,
    styleIdMap,
    importedStyleIds: materializedStyles.map(({ styleId }) => styleId),
    ...defaultParagraphStyleId !== undefined && { defaultParagraphStyleId }
  };
};
export {
  importReferencedStyleDefinitions,
  styleClosureNumberingReferences
};
