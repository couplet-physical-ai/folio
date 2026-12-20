// src/text-shaping.ts
import { parseSfnt } from "./fonts/sfnt/parse.js";
import { subsetTrueType } from "./fonts/sfnt/subset.js";
import {
  BIDI_DIRECTION,
  getShaper,
  SHAPING_DIRECTION
} from "./shaping/shaper.js";
export {
  BIDI_DIRECTION,
  SHAPING_DIRECTION,
  getShaper,
  parseSfnt,
  subsetTrueType
};
