/**
 * Font Loader
 *
 * Manages font availability for the DOCX editor. Fonts are bundled via
 * `@stll/folio-fonts` (WOFF2, no external requests). This module
 * tracks which fonts are loaded and provides callbacks for re-rendering
 * when fonts become available.
 */
/**
 * Mapping from authored faces to local substitutes and generic families.
 * The resolver supplies the visual fallback stack; this map is used for
 * font availability checks and preloading.
 */
export declare const FONT_MAPPING: Record<string, string>;
/**
 * Mark a font as loaded. For bundled fonts this is immediate;
 * for others it checks CSS Font Loading API.
 */
export declare function loadFont(fontFamily: string): Promise<boolean>;
/**
 * Load multiple fonts.
 */
export declare function loadFonts(families: string[]): Promise<void>;
/**
 * Load fonts with mapping: maps Office font names to bundled equivalents
 * and marks them as loaded.
 */
export declare function loadFontsWithMapping(families: string[] | undefined): Promise<void>;
export declare function isFontLoaded(fontFamily: string): boolean;
export declare function isLoading(): boolean;
export declare function getLoadedFonts(): string[];
export declare function onFontsLoaded(callback: (fonts: string[]) => void): () => void;
/**
 * Check if a font is available using canvas measurement.
 */
export declare function canRenderFont(fontFamily: string, fallbackFont?: string): boolean;
/**
 * Load a font from a raw buffer (e.g., embedded in DOCX).
 */
export declare function loadFontFromBuffer(fontFamily: string, buffer: ArrayBuffer, options?: {
    weight?: number | string;
    style?: "normal" | "italic";
}): Promise<boolean>;
/**
 * Preload common document fonts (no-op now since fonts are bundled).
 */
export declare function preloadCommonFonts(): void;
