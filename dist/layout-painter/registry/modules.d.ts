/**
 * Default feature-module registry.
 *
 * To add a new OOXML renderer:
 *   1. Create `modules/<kind>.ts` exporting a `FeatureModule<"...">`.
 *   2. Add one import + `register(...)` line below.
 *
 * Discovery is explicit (not glob-based) so register lines are greppable
 * and tree-shaking stays deterministic.
 */
import type { FeatureRegistry } from "./registry.js";
export declare function createDefaultRegistry(): FeatureRegistry;
