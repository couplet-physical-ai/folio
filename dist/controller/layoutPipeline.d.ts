import type { EditorState } from "prosemirror-state";
import { type LayoutOutcome, type LayoutPipelineDeps } from "./layoutPipelineExecution.js";
import type { LayoutRunOptions } from "./layoutRunOptions.js";
export type { LayoutOutcome, LayoutPipelineDeps, } from "./layoutPipelineExecution.js";
/** Run a synchronous layout pass for consumers of the core pipeline. */
export declare function runLayoutPipeline<THfPMs>(deps: LayoutPipelineDeps<THfPMs>, state: EditorState, options?: LayoutRunOptions): LayoutOutcome;
