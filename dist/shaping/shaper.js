// src/shaping/shaper.ts
import { TaggedError } from "better-result";
import initializeShaper, {
  resolveBidi as resolveBidiInWasm,
  shapeRun as shapeRunInWasm
} from "#generated/text_shaper.js";
var SHAPING_DIRECTION = {
  leftToRight: "ltr",
  rightToLeft: "rtl"
};
var BIDI_DIRECTION = {
  leftToRight: "ltr",
  rightToLeft: "rtl",
  auto: "auto"
};
var ShaperErrorBase = TaggedError("ShaperError");

class ShaperError extends ShaperErrorBase {
}
var HEADER_FIELDS = 2;
var FIELDS_PER_GLYPH = 6;
var decode = (buffer) => {
  const unitsPerEm = buffer[0] ?? 0;
  const glyphCount = buffer[1] ?? 0;
  const glyphs = [];
  for (let index = 0;index < glyphCount; index += 1) {
    const at = HEADER_FIELDS + index * FIELDS_PER_GLYPH;
    glyphs.push({
      glyphId: buffer[at] ?? 0,
      cluster: buffer[at + 1] ?? 0,
      xAdvance: buffer[at + 2] ?? 0,
      yAdvance: buffer[at + 3] ?? 0,
      xOffset: buffer[at + 4] ?? 0,
      yOffset: buffer[at + 5] ?? 0
    });
  }
  return { glyphs, unitsPerEm };
};
var decodeBidi = (buffer) => {
  const count = buffer[1] ?? 0;
  const levelsAt = HEADER_FIELDS;
  const orderAt = HEADER_FIELDS + count;
  return {
    paragraphLevel: buffer[0] ?? 0,
    levels: Array.from(buffer.subarray(levelsAt, orderAt)),
    visualOrder: Array.from(buffer.subarray(orderAt, orderAt + count))
  };
};
var RIGHT_TO_LEFT_BY_BIDI_DIRECTION = {
  ltr: false,
  rtl: true,
  auto: undefined
};
var shaper = {
  resolveBidi: ({ text, direction }) => decodeBidi(resolveBidiInWasm(text, RIGHT_TO_LEFT_BY_BIDI_DIRECTION[direction])),
  shapeRun: ({
    font,
    faceIndex = 0,
    text,
    direction,
    script = "",
    language = "",
    featuresOn = [],
    featuresOff = [],
    weight
  }) => {
    try {
      return decode(shapeRunInWasm(font, faceIndex, text, direction === SHAPING_DIRECTION.rightToLeft, script, language, [...featuresOn], [...featuresOff], weight));
    } catch (cause) {
      throw new ShaperError({
        message: "Could not shape a run of text",
        cause
      });
    }
  }
};
var loading;
var getShaper = (source) => {
  loading ??= initializeShaper(source === undefined ? undefined : { module_or_path: source.wasm }).then(() => {
    resolved = shaper;
    return shaper;
  }).catch((cause) => {
    loading = undefined;
    throw new ShaperError({
      message: "Could not initialize the text shaper",
      cause
    });
  });
  return loading;
};
var shaperLoaded = () => loading !== undefined;
var resolved = null;
var resolvedShaper = () => resolved;
export {
  BIDI_DIRECTION,
  SHAPING_DIRECTION,
  ShaperError,
  getShaper,
  resolvedShaper,
  shaperLoaded
};
