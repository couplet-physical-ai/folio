/**
 * Folio model seam — the named, pure-data "lingua franca" surface (Seam 2).
 *
 * This barrel is the single entry point for folio's behavior-free data layer:
 * the docx document model, block ids, enum-value tables, the layout/flow data
 * shapes, and the measurement data shapes. It is pure data only — no
 * ProseMirror, no DOM render, no React, no engine behavior. The
 * `folio-layer-boundaries/model-is-pure-data` oxlint rule and the
 * `core/__tests__/model-purity.test.ts` architecture test fence the underlying
 * type modules so behavior can never creep into them.
 *
 * The document model (`types/*`) and the layout/flow model
 * (`layout-engine/types`) share several simple names (`Run`, `TableCell`,
 * `TableRow`) that are distinct types in each layer. To keep this surface
 * lossless rather than silently dropping the colliding names, the document
 * model is re-exported flat and the layout/measure shapes are namespaced
 * (`Layout.FlowBlock`, `Measure.RunMeasurement`).
 *
 * This is an additive, parallel entry: existing imports are unchanged. The
 * physical relocation of these modules under `core/model/` is deferred to the
 * package split.
 */
export type * from "./types/document.js";
export * from "./types/block-id.js";
export * from "./types/documentEnumValues.js";
export * as Layout from "./layout-engine/types.js";
export type * as Measure from "./layout-engine/measure/measureTypes.js";
