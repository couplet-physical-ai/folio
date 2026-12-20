// src/utils/textDirectionFlow.ts
import {
  TEXT_DIRECTION_FLOW_BY_TOKEN
} from "@stll/docx-core/model";
var TEXT_FLOW_CSS = {
  tb: { writingMode: "horizontal-tb" },
  tbV: { writingMode: "horizontal-tb" },
  rl: { writingMode: "vertical-rl" },
  rlV: { writingMode: "vertical-rl" },
  lrV: { writingMode: "vertical-lr" },
  lr: { writingMode: "vertical-lr", rotateDegrees: 180 }
};
var textFlowCss = (direction) => TEXT_FLOW_CSS[TEXT_DIRECTION_FLOW_BY_TOKEN[direction]];
export {
  textFlowCss
};
