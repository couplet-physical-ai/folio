import type { BlockCustomXml } from "../types/document.js";
import { type XmlElement } from "./xmlParser.js";
/** Capture the wrapper independently of its modeled and preserved children. */
export declare const blockCustomXmlShell: (element: XmlElement) => Pick<BlockCustomXml, "openingXml" | "closingXml">;
