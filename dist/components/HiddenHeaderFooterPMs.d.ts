import type { NamedExoticComponent, RefAttributes } from "react";
import type { EditorView } from "prosemirror-view";
import type { HeaderFooterEditorManager, HeaderFooterPartKey, HeaderFooterPartKind } from "@stll/folio-core/controller/headerFooterEditorManager";
import type { HiddenEditorApi } from "@stll/folio-core/controller/hiddenEditorApi";
import type { CanonicalRefusalGround } from "@stll/folio-core/types/canonicalCapabilities";
import type { Document, HeaderFooter, StyleDefinitions } from "@stll/folio-core/types/document";
import type { DeepReadonly, ReadonlyDocument } from "@stll/folio-core/types/documentModel";
export type HfPartKind = HeaderFooterPartKind;
export type HfPartKey = HeaderFooterPartKey;
export type HiddenHeaderFooterPMsRef = {
    insertPageField: HeaderFooterEditorManager["insertPageField"];
    getHostElement: () => HTMLElement | null;
    getView: (rId: string) => EditorView | null;
    listSlots: () => HfPartKey[];
    /** Brings every mounted header and footer editor to the session's document. */
    sync: () => void;
};
export type HiddenHeaderFooterPMsProps = {
    /** The document model; the header and footer editors only read it. */
    document: ReadonlyDocument | null;
    readOnly?: boolean;
    getCanonicalApi?: () => HiddenEditorApi | null;
    /**
     * The canonical session's own document, read without a copy; null outside
     * a session. The editor's story managers only read it.
     */
    readCanonicalDocument: () => ReadonlyDocument | null;
    onSessionRefusal?: (reason: string, ground: CanonicalRefusalGround, error?: Error) => void;
    styles?: DeepReadonly<StyleDefinitions> | null;
    defaultTabStopTwips?: number | null;
    onTransaction?: (rId: string, kind: HfPartKind, view: EditorView, docChanged: boolean, selectionChanged: boolean) => void;
};
export declare const enumerateHfSlotsFromParts: ({ headers, footers, }: {
    headers: Map<string, HeaderFooter> | undefined;
    footers: Map<string, HeaderFooter> | undefined;
}) => HeaderFooterPartKey[];
export declare const enumerateHfSlots: (document: Document | null) => HeaderFooterPartKey[];
export declare const HiddenHeaderFooterPMs: NamedExoticComponent<HiddenHeaderFooterPMsProps & RefAttributes<HiddenHeaderFooterPMsRef>>;
