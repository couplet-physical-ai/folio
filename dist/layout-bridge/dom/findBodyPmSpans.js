// src/layout-bridge/dom/findBodyPmSpans.ts
import {
  PAINTED_RANGE_SELECTOR,
  PAINTED_START_SELECTOR,
  paintedStartSelector
} from "../../utils/paintedPositions.js";
var BODY_SCOPE = ".layout-page-content";
function findBodyPmSpans(container) {
  return Array.from(container.querySelectorAll(`${BODY_SCOPE} span${PAINTED_RANGE_SELECTOR}`));
}
function findBodyEmptyRuns(container) {
  return Array.from(container.querySelectorAll(`${BODY_SCOPE} .layout-empty-run`));
}
function findBodyPmAnchors(container) {
  return Array.from(container.querySelectorAll(`${BODY_SCOPE} ${PAINTED_START_SELECTOR}`));
}
function findBodyPmAnchor(container, pmStart) {
  if (!Number.isFinite(pmStart)) {
    return null;
  }
  return container.querySelector(`${BODY_SCOPE} ${paintedStartSelector(pmStart)}`);
}
export {
  findBodyEmptyRuns,
  findBodyPmAnchor,
  findBodyPmAnchors,
  findBodyPmSpans
};
