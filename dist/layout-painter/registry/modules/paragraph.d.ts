/**
 * Paragraph feature module — wraps `renderParagraphFragment`.
 *
 * The paragraph orchestrator is intentionally still monolithic: it dispatches
 * paragraph-internal kinds (runs, fields, inline images, hyperlinks). Future
 * work can split that into a sub-registry without changing this module's
 * external contract.
 */
import type { FeatureModule } from "../types.js";
export declare const paragraphModule: FeatureModule<"paragraph">;
