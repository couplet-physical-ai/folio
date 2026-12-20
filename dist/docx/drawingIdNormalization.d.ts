import type { DrawingContent } from "../types/document.js";
import type { DeepReadonly } from "../types/documentModel.js";
import { type DocxParagraphSurfaces } from "./paragraphTraversal.js";
/** Drawing IDs are package-local identifiers, not image content. */
export declare const drawingXmlWithoutIdentity: (xml: string) => string;
/** Every drawing id the surfaces use, in the model or in preserved markup. */
export declare const usedDrawingIds: (surfaces: DocxParagraphSurfaces) => Set<number>;
/** A drawing id `used` does not hold yet, added to it. */
export declare const takeDrawingId: (used: Set<number>) => string;
/** The drawing numbered `id`, in the model and in its preserved markup. */
export declare const withDrawingId: (drawing: DeepReadonly<DrawingContent>, id: string) => DeepReadonly<DrawingContent>;
export declare const normalizeDrawingIds: (surfaces: DocxParagraphSurfaces) => void;
