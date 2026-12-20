/**
 * The inline styles of a painted page's shell.
 *
 * Every layout pass applies them to every page shell. The page's text
 * inherits colour and font from the shell, so a property written to another
 * value and back within a pass restyles every line painted on the page, on
 * every keystroke. Each property therefore appears once, with its final
 * value: writing a value the shell already holds changes nothing.
 */
import { resolveFontFamily } from "../utils/fontResolver.js";
import { type MeasuredTextProperty } from "../utils/measuredTextStyles.js";
type PageShellStyleProperty = "position" | "width" | "height" | "backgroundColor" | "color" | "overflow" | "border" | "boxShadow" | "outline" | "fontFamily" | "fontSize" | MeasuredTextProperty;
export type PageShellStyleOptions = NonNullable<Parameters<typeof resolveFontFamily>[1]> & {
    backgroundColor?: string | undefined;
};
/** The shell's styles for a `width` x `height` page, one value per property. */
export declare const pageShellStyles: (width: number, height: number, options: PageShellStyleOptions) => Readonly<Record<PageShellStyleProperty, string>>;
/** Give `element` the shell styles, each property written once. */
export declare const applyPageShellStyles: (element: HTMLElement, width: number, height: number, options: PageShellStyleOptions) => void;
export {};
