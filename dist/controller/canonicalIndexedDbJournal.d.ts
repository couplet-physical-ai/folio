import type { CanonicalTabJournal } from "./canonicalTabRoom.js";
/**
 * The durable journal of the tab room `room` (the room's name and the
 * snapshot id, so two documents never share one), in `factory`'s databases.
 */
export declare const openCanonicalIndexedDbJournal: (room: string, factory?: IDBFactory) => CanonicalTabJournal;
