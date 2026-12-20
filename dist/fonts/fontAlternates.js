// src/fonts/fontAlternates.ts
var MAX_ALTERNATE_NAME_LENGTH = 31;
var normalizeFontName = (name) => name.trim().toLowerCase();
var buildFontAlternates = (fontTable) => {
  const alternates = new Map;
  for (const font of fontTable?.fonts ?? []) {
    const primary = normalizeFontName(font.name);
    const alternate = font.altName?.trim();
    if (!primary || !alternate || alternate.length > MAX_ALTERNATE_NAME_LENGTH || normalizeFontName(alternate) === primary) {
      continue;
    }
    alternates.set(primary, alternate);
  }
  return alternates;
};
var getFontAlternate = (family, alternates) => family === undefined ? undefined : alternates?.get(normalizeFontName(family));
export {
  buildFontAlternates,
  getFontAlternate
};
