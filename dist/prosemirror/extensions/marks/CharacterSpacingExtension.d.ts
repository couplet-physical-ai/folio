/**
 * Character Spacing Mark Extension
 *
 * Handles: character spacing (w:spacing), position/raise-lower (w:position),
 * horizontal scale (w:w), and kerning (w:kern).
 *
 * Single mark with multiple attributes to avoid mark explosion.
 */
import type { MarkExtension } from "../types.js";
export declare const CharacterSpacingExtension: (options?: Partial<Record<string, unknown>> | undefined) => MarkExtension;
