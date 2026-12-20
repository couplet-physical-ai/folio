/**
 * Feature-module registry for the layout painter.
 *
 * O(1) dispatch keyed on `Fragment["kind"]`. Modules self-describe their
 * kind; the registry routes each fragment to its module's `render()`. A
 * fallback closes the loop for unknown kinds and for fragments arriving
 * without a resolved block/measure.
 */
import type { Fragment } from "../../layout-engine/types.js";
import type { FeatureDispatchInput, FeatureFallback, FeatureModule } from "./types.js";
export type FeatureRegistry = {
    register: <TKind extends Fragment["kind"]>(mod: FeatureModule<TKind>) => void;
    get: <TKind extends Fragment["kind"]>(kind: TKind) => FeatureModule<TKind> | undefined;
    has: (kind: Fragment["kind"]) => boolean;
    render: (input: FeatureDispatchInput) => HTMLElement;
};
export type CreateFeatureRegistryOptions = {
    /**
     * Hook for unknown kinds and fragments with no resolved block/measure.
     * Defaults to the placeholder renderer in `renderFragment.ts`.
     */
    fallback?: FeatureFallback;
};
/**
 * Build a new feature registry. Callers register modules, then dispatch via
 * `render()`. The registry never mutates module objects.
 */
export declare function createFeatureRegistry(options?: CreateFeatureRegistryOptions): FeatureRegistry;
