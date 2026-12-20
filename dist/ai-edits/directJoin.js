// src/ai-edits/directJoin.ts
import { SPLIT_HALVES } from "@stll/docx-core/ops";
var directJoinSurvivor = ({ laterMarkRemains } = {
  laterMarkRemains: true
}) => laterMarkRemains ? SPLIT_HALVES.SECOND : SPLIT_HALVES.FIRST;
var directJoinTakes = (first, second) => [first, second];
export {
  directJoinSurvivor,
  directJoinTakes
};
