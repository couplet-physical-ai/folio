// src/controller/layoutPipeline.ts
import { createDisplayListPagePainter } from "../display-list/editor/displayListPagePainter.js";
import { PAGE_RENDERER } from "../display-list/editor/pageRenderer.js";
import {
  runLayoutPipelineWithPainter
} from "./layoutPipelineExecution.js";
function runLayoutPipeline(deps, state, options) {
  return runLayoutPipelineWithPainter(deps.pageRenderer === PAGE_RENDERER.displayList ? { ...deps, displayListPagePainter: createDisplayListPagePainter } : deps, state, options);
}
export {
  runLayoutPipeline
};
