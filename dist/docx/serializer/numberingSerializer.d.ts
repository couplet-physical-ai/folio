/**
 * Numbering Serializer - Serialize numbering definitions back to OOXML XML
 *
 * Converts the parsed {@link NumberingDefinitions} model (abstract numberings
 * and concrete numbering instances) back into `word/numbering.xml`.
 *
 * Every container writes its children in the order its content model declares
 * through the same generated sequence that its parser uses for capture
 * positions. Unmodelled markup therefore returns to its schema slot.
 *
 * Save paths still splice definitions rather than overwrite the whole part:
 * they compare this output with a re-serialization of the original model and
 * retain byte-exact source definitions that the editor did not change.
 */
import type { NumberingDefinitions } from "../../types/document.js";
/** Serialize a complete `word/numbering.xml` part. */
export declare function serializeNumberingXml(numbering: NumberingDefinitions): string;
