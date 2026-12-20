import { type LoadedPackage } from "./package.js";
type DocumentPropertiesArgs = {
    source: LoadedPackage;
    template: LoadedPackage;
};
/**
 * The properties parts of the output, by path: each one the template states
 * takes the source's content, or none. A title or an author the template
 * states describes the template. Its company stays, and so do its custom
 * properties: a letterhead can show them, and the letterhead is the
 * template's.
 */
export declare const outputDocumentProperties: ({ source, template, }: DocumentPropertiesArgs) => Promise<ReadonlyMap<string, string>>;
export {};
