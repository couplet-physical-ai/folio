// src/controller/canonicalIndexedDbJournal.ts
import * as v from "valibot";
import { toWireJson } from "./canonicalRoomWire.js";
var DATABASE = "folio-canonical-rooms";
var DATABASE_VERSION = 1;
var RECORDS = "records";
var TERMS = "terms";
var ROW = v.object({ record: v.unknown() });
var TERM_ROW = v.object({ term: v.pipe(v.number(), v.safeInteger()) });
var requested = (request) => new Promise((resolve, reject) => {
  request.addEventListener("success", () => resolve(request.result));
  request.addEventListener("error", () => reject(request.error));
});
var committed = (transaction) => new Promise((resolve, reject) => {
  transaction.addEventListener("complete", () => resolve());
  transaction.addEventListener("error", () => reject(transaction.error));
  transaction.addEventListener("abort", () => reject(transaction.error));
});
var openCanonicalIndexedDbJournal = (room, factory = indexedDB) => {
  let opened;
  const database = () => {
    opened ??= new Promise((resolve, reject) => {
      const request = factory.open(DATABASE, DATABASE_VERSION);
      request.addEventListener("upgradeneeded", () => {
        const created = request.result;
        created.createObjectStore(RECORDS, { keyPath: ["room", "index"] });
        created.createObjectStore(TERMS, { keyPath: "room" });
      });
      request.addEventListener("success", () => resolve(request.result));
      request.addEventListener("error", () => {
        opened = undefined;
        reject(request.error);
      });
    });
    return opened;
  };
  const rows = IDBKeyRange.bound([room, 0], [room, Number.MAX_SAFE_INTEGER]);
  return {
    load: async () => {
      const transaction = (await database()).transaction([RECORDS, TERMS], "readonly");
      const [stored, term] = await Promise.all([
        requested(transaction.objectStore(RECORDS).getAll(rows)),
        requested(transaction.objectStore(TERMS).get(room))
      ]);
      const records = [];
      for (const row of stored) {
        const parsed = v.safeParse(ROW, row);
        records.push(parsed.success ? parsed.output.record : row);
      }
      const termRow = v.safeParse(TERM_ROW, term);
      return { records, term: termRow.success ? termRow.output.term : 0 };
    },
    storeTerm: async (term) => {
      const transaction = (await database()).transaction(TERMS, "readwrite");
      transaction.objectStore(TERMS).put({ room, term });
      await committed(transaction);
    },
    append: async (records) => {
      const transaction = (await database()).transaction(RECORDS, "readwrite");
      const store = transaction.objectStore(RECORDS);
      const add = async () => {
        const count = await requested(store.count(rows));
        for (const [offset, record] of records.entries())
          store.add({
            room,
            index: count + offset,
            record: toWireJson(record)
          });
      };
      await Promise.all([committed(transaction), add()]);
    }
  };
};
export {
  openCanonicalIndexedDbJournal
};
