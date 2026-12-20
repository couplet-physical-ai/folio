/**
 * Image feature module — renders `ImageFragment`.
 *
 * Thin wrapper over `renderImageFragment`. Kept as a module so the
 * registry can dispatch image fragments uniformly and so future
 * variants (e.g. SVG, EMF preview) can plug in alongside.
 */
import type { FeatureModule } from "../types.js";
export declare const imageModule: FeatureModule<"image">;
