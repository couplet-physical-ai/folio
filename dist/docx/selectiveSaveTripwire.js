// src/docx/selectiveSaveTripwire.ts
import { panic } from "better-result";
import { readDocxZip } from "@stll/docx-core/zip";
var IGNORED_PATHS = new Set(["docProps/core.xml"]);
async function listEntries(buffer) {
  const zip = await readDocxZip(buffer);
  const paths = zip.paths().filter((path) => !IGNORED_PATHS.has(path)).toSorted();
  return { zip, paths };
}
function bytesEqual(a, b) {
  if (a.length !== b.length) {
    return false;
  }
  for (let i = 0;i < a.length; i++) {
    if (a[i] !== b[i]) {
      return false;
    }
  }
  return true;
}
function readEntryBytes(zip, path, side) {
  const entry = zip.entry(path);
  if (!entry) {
    panic(`Missing ${side} zip entry: ${path}`);
  }
  return entry.bytes();
}
function readCommonEntryBytes(selectiveZip, fullZip) {
  return Promise.all(selectiveZip.paths.map(async (path) => {
    const [selective, full] = await Promise.all([
      readEntryBytes(selectiveZip.zip, path, "selective"),
      readEntryBytes(fullZip.zip, path, "full")
    ]);
    return { path, selective, full };
  }));
}
async function compareSelectiveVsFull(selective, full) {
  if (selective === null) {
    return { kind: "selective-skipped", reason: "selective-returned-null" };
  }
  const [selectiveZip, fullZip] = await Promise.all([
    listEntries(selective),
    listEntries(full)
  ]);
  const selectiveSet = new Set(selectiveZip.paths);
  const fullSet = new Set(fullZip.paths);
  const onlyInSelective = [];
  const onlyInFull = [];
  for (const path of selectiveSet) {
    if (!fullSet.has(path)) {
      onlyInSelective.push(path);
    }
  }
  for (const path of fullSet) {
    if (!selectiveSet.has(path)) {
      onlyInFull.push(path);
    }
  }
  if (onlyInSelective.length > 0 || onlyInFull.length > 0) {
    return { kind: "entry-set-diff", onlyInSelective, onlyInFull };
  }
  const entries = await readCommonEntryBytes(selectiveZip, fullZip);
  for (const { path, selective: selectiveBytes, full: fullBytes } of entries) {
    if (!bytesEqual(selectiveBytes, fullBytes)) {
      return {
        kind: "entry-byte-diff",
        path,
        selectiveSize: selectiveBytes.length,
        fullSize: fullBytes.length
      };
    }
  }
  return { kind: "match" };
}
export {
  compareSelectiveVsFull
};
