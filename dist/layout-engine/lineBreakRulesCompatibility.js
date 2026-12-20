// src/layout-engine/lineBreakRulesCompatibility.ts
var FIRST_NO_BREAK_SPACE_JOIN_COMPATIBILITY_MODE = 14;
var resolveLineBreakRules = (settings) => {
  const rules = settings?.lineBreakRules;
  const mode = settings?.compatibilityMode;
  if (mode === undefined || mode < FIRST_NO_BREAK_SPACE_JOIN_COMPATIBILITY_MODE) {
    return rules;
  }
  return { ...rules, noBreakSpaceJoinsSpaces: true };
};
export {
  resolveLineBreakRules
};
