// src/prosemirror/styles/styleToggleCascade.ts
import {
  mergeTextFormatting,
  STYLE_TOGGLE_KEYS
} from "../../utils/textFormattingMerge.js";
var cascadeStyleFromResolvedBase = ({
  baseFormatting,
  defaultsActiveProperties,
  styleFormatting
}) => {
  const defaultsActive = new Set(defaultsActiveProperties);
  const toggleStates = new Map;
  for (const key of STYLE_TOGGLE_KEYS) {
    const value = baseFormatting?.[key];
    if (value !== undefined) {
      toggleStates.set(key, { value, defaultsActive: defaultsActive.has(key) });
    }
  }
  return cascadeStyleTextFormatting([
    {
      cascade: {
        formatting: baseFormatting,
        toggleStates,
        type: "styleToggleCascade"
      },
      type: "carried"
    },
    { formatting: styleFormatting, type: "style" }
  ]).formatting;
};
function cascadeStyleTextFormatting(levels, options) {
  let formatting = options?.ordinaryFormatting ? mergeTextFormatting(undefined, options.ordinaryFormatting) : undefined;
  const mergeOrdinaryFormatting = options === undefined;
  const toggleStates = new Map;
  for (const level of levels) {
    if (level.type === "carried") {
      if (mergeOrdinaryFormatting && level.cascade.formatting) {
        formatting = mergeTextFormatting(formatting, level.cascade.formatting);
      }
      for (const [key, state] of level.cascade.toggleStates) {
        toggleStates.set(key, state);
      }
      continue;
    }
    if (!level.formatting) {
      continue;
    }
    if (mergeOrdinaryFormatting) {
      formatting = mergeTextFormatting(formatting, level.formatting);
    }
    for (const key of STYLE_TOGGLE_KEYS) {
      const value = level.formatting[key];
      if (value === undefined) {
        continue;
      }
      const inherited = toggleStates.get(key);
      if (level.type === "direct") {
        toggleStates.set(key, { value, defaultsActive: false });
      } else if (!value) {
        continue;
      } else if (level.type === "defaults") {
        toggleStates.set(key, { value: true, defaultsActive: true });
      } else {
        toggleStates.set(key, {
          value: inherited?.defaultsActive === true ? true : !(inherited?.value ?? false),
          defaultsActive: inherited?.defaultsActive === true
        });
      }
    }
  }
  if (!formatting && toggleStates.size > 0) {
    formatting = {};
  }
  for (const [key, state] of toggleStates) {
    if (formatting) {
      formatting[key] = state.value;
    }
  }
  return { formatting, toggleStates, type: "styleToggleCascade" };
}
export {
  cascadeStyleFromResolvedBase,
  cascadeStyleTextFormatting
};
