// src/docx/strictNames.gen.ts
var TRANSITIONAL_NAME_BY_STRICT_NAME = {
  "CT_Border end": "right",
  "CT_Border start": "left",
  "CT_Ind @end": "right",
  "CT_Ind @endChars": "rightChars",
  "CT_Ind @start": "left",
  "CT_Ind @startChars": "leftChars",
  "CT_TblWidth end": "right",
  "CT_TblWidth start": "left"
};
var STRICT_NAMES = [
  "CT_Border end",
  "CT_Border start",
  "CT_Ind @end",
  "CT_Ind @endChars",
  "CT_Ind @start",
  "CT_Ind @startChars",
  "CT_TblWidth end",
  "CT_TblWidth start"
];
var STRICT_NAMES_BY_TRANSITIONAL_NAME = {
  "CT_Border left": ["start"],
  "CT_Border right": ["end"],
  "CT_Ind @left": ["start"],
  "CT_Ind @leftChars": ["startChars"],
  "CT_Ind @right": ["end"],
  "CT_Ind @rightChars": ["endChars"],
  "CT_TblWidth left": ["start"],
  "CT_TblWidth right": ["end"]
};
export {
  STRICT_NAMES,
  STRICT_NAMES_BY_TRANSITIONAL_NAME,
  TRANSITIONAL_NAME_BY_STRICT_NAME
};
