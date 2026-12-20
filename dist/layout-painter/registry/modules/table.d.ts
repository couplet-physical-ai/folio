/**
 * Table feature module — wraps `renderTableFragment`.
 *
 * Like paragraph, the table orchestrator still owns row/cell rendering.
 * Splitting cell-level renderers into a sub-registry is future work.
 */
import type { FeatureModule } from "../types.js";
export declare const tableModule: FeatureModule<"table">;
