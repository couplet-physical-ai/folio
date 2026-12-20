// src/docx/encryption/compoundFile.ts
import { Result } from "better-result";
import { decodeText } from "../../utils/textEncoding.js";
import { joinBytes } from "./cryptoBytes.js";
var HEADER_BYTES = 512;
var DIRECTORY_RECORD_BYTES = 128;
var HEADER_DIFAT_SLOTS = 109;
var SIGNATURE = [208, 207, 17, 224, 161, 177, 26, 225];
var LITTLE_ENDIAN_MARK = 65534;
var SECTOR_FREE = 4294967295;
var SECTOR_END = 4294967294;
var SECTOR_DIFAT = 4294967292;
var DIR_NONE = 4294967295;
var ENTRY_KIND = {
  STORAGE: 1,
  STREAM: 2,
  ROOT: 5
};
var viewOf = (bytes) => new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
var u16 = (view, offset) => view.getUint16(offset, true);
var u32 = (view, offset) => view.getUint32(offset, true);
var u64 = (view, offset) => {
  const low = BigInt(view.getUint32(offset, true));
  const high = BigInt(view.getUint32(offset + 4, true));
  return high << 32n | low;
};
var decodeName = (nameBytes) => {
  const decoded = decodeText(nameBytes, { encoding: "utf-16le" });
  let end = decoded.length;
  while (end > 0 && decoded.charCodeAt(end - 1) === 0) {
    end--;
  }
  return decoded.slice(0, end);
};
var sectorOffset = (sectorId, sectorBytes) => (sectorId + 1) * sectorBytes;
var readHeader = (file) => {
  if (file.length < HEADER_BYTES) {
    throw new Error(`Compound file header truncated (${file.length} bytes)`);
  }
  for (let i = 0;i < SIGNATURE.length; i++) {
    if (file[i] !== SIGNATURE[i]) {
      throw new Error("Invalid compound file signature");
    }
  }
  const view = viewOf(file);
  const major = u16(view, 26);
  const endian = u16(view, 28);
  const sectorShift = u16(view, 30);
  const miniShift = u16(view, 32);
  const sectorBytes = 1 << sectorShift;
  const miniSectorBytes = 1 << miniShift;
  if (endian !== LITTLE_ENDIAN_MARK) {
    throw new Error(`Unsupported compound file endianness: 0x${endian.toString(16)}`);
  }
  if (!(major === 3 && sectorBytes === 512 || major === 4 && sectorBytes === 4096)) {
    throw new Error(`Unsupported compound file version ${major} (sector size ${sectorBytes})`);
  }
  const headerDifat = [];
  for (let slot = 0;slot < HEADER_DIFAT_SLOTS; slot++) {
    const id = u32(view, 76 + slot * 4);
    if (id !== SECTOR_FREE) {
      headerDifat.push(id);
    }
  }
  return {
    sectorBytes,
    miniSectorBytes,
    fatSectorCount: u32(view, 44),
    directoryStartSector: u32(view, 48),
    miniCutoff: u32(view, 56),
    miniFatStart: u32(view, 60),
    miniFatSectorCount: u32(view, 64),
    difatStart: u32(view, 68),
    difatSectorCount: u32(view, 72),
    headerDifat
  };
};
var loadSector = (file, header, sectorId) => {
  if (sectorId >= SECTOR_DIFAT) {
    throw new Error(`Invalid sector id 0x${sectorId.toString(16)}`);
  }
  const offset = sectorOffset(sectorId, header.sectorBytes);
  if (offset + header.sectorBytes > file.length) {
    throw new Error(`Sector ${sectorId} extends past end of file`);
  }
  return file.subarray(offset, offset + header.sectorBytes);
};
var loadFatSectorIds = (file, header) => {
  const physicalSectors = Math.floor(file.length / header.sectorBytes) - 1;
  if (header.fatSectorCount > physicalSectors) {
    throw new Error(`Declared FAT sector count ${header.fatSectorCount} exceeds the ${physicalSectors} sectors in the file`);
  }
  const ids = [...header.headerDifat];
  const maxDifatSectors = Math.ceil(file.length / header.sectorBytes);
  const stepLimit = Math.min(header.difatSectorCount, maxDifatSectors);
  const seen = new Set;
  let chain = header.difatStart;
  for (let step = 0;step < stepLimit; step++) {
    if (chain === SECTOR_END || chain === SECTOR_FREE) {
      break;
    }
    if (seen.has(chain)) {
      throw new Error(`DIFAT chain loop at sector ${chain}`);
    }
    seen.add(chain);
    const sector = loadSector(file, header, chain);
    const view = viewOf(sector);
    const slotsPerSector = header.sectorBytes / 4 - 1;
    for (let slot = 0;slot < slotsPerSector; slot++) {
      const id = u32(view, slot * 4);
      if (id !== SECTOR_FREE) {
        ids.push(id);
      }
    }
    chain = u32(view, header.sectorBytes - 4);
  }
  if (ids.length < header.fatSectorCount) {
    throw new Error("DIFAT chain shorter than declared FAT sector count");
  }
  const fatSectorIds = ids.slice(0, header.fatSectorCount);
  const listed = new Set;
  for (const id of fatSectorIds) {
    if (listed.has(id)) {
      throw new Error(`FAT sector ${id} listed more than once`);
    }
    listed.add(id);
  }
  return fatSectorIds;
};
var loadFat = (file, header) => {
  const table = [];
  for (const fatSectorId of loadFatSectorIds(file, header)) {
    const sector = loadSector(file, header, fatSectorId);
    const view = viewOf(sector);
    const entries = header.sectorBytes / 4;
    for (let i = 0;i < entries; i++) {
      table.push(u32(view, i * 4));
    }
  }
  return table;
};
var followSectorChain = (file, header, fat, start) => {
  if (start === SECTOR_END || start === SECTOR_FREE) {
    return new Uint8Array(0);
  }
  const parts = [];
  const seen = new Set;
  let sectorId = start;
  while (sectorId !== SECTOR_END) {
    if (seen.has(sectorId)) {
      throw new Error(`Sector chain loop at sector ${sectorId}`);
    }
    if (sectorId >= fat.length) {
      throw new Error(`Sector ${sectorId} outside FAT`);
    }
    seen.add(sectorId);
    parts.push(loadSector(file, header, sectorId));
    const next = fat[sectorId];
    if (next === undefined) {
      throw new Error(`FAT missing link after sector ${sectorId}`);
    }
    sectorId = next;
  }
  return joinBytes(parts);
};
var loadDirectory = (file, header, fat) => {
  const raw = followSectorChain(file, header, fat, header.directoryStartSector);
  const records = [];
  for (let pos = 0;pos + DIRECTORY_RECORD_BYTES <= raw.length; pos += DIRECTORY_RECORD_BYTES) {
    const slice = raw.subarray(pos, pos + DIRECTORY_RECORD_BYTES);
    const view = viewOf(slice);
    const nameChars = Math.max(0, Math.min(u16(view, 64), 64) - 2);
    records.push({
      name: decodeName(slice.subarray(0, nameChars)),
      kind: slice[66] ?? 0,
      leftId: u32(view, 68),
      rightId: u32(view, 72),
      childId: u32(view, 76),
      firstSector: u32(view, 116),
      byteLength: (() => {
        const size = u64(view, 120);
        if (size > BigInt(Number.MAX_SAFE_INTEGER)) {
          throw new Error(`Stream too large: ${size.toString()}`);
        }
        return Number(size);
      })()
    });
  }
  return records;
};
var walkSiblingTree = (records, rootId, visit) => {
  const queue = [];
  const enqueueSubtree = (id) => {
    if (id === DIR_NONE || id >= records.length) {
      return;
    }
    const stack = [id];
    const queued = new Set;
    while (stack.length > 0) {
      const current = stack.pop();
      if (queued.has(current)) {
        throw new Error(`Directory sibling loop at entry ${current}`);
      }
      queued.add(current);
      queue.push(current);
      const node = records[current];
      if (!node) {
        continue;
      }
      if (node.leftId !== DIR_NONE) {
        stack.push(node.leftId);
      }
      if (node.rightId !== DIR_NONE) {
        stack.push(node.rightId);
      }
    }
  };
  enqueueSubtree(rootId);
  for (const id of queue) {
    const record = records[id];
    if (record) {
      visit(record);
    }
  }
};
var resolvePath = (records, path) => {
  const parts = path.split("/").filter(Boolean);
  const root = records[0];
  if (!root) {
    return null;
  }
  let current = root;
  for (const part of parts) {
    if (current.kind !== ENTRY_KIND.ROOT && current.kind !== ENTRY_KIND.STORAGE) {
      return null;
    }
    let match = null;
    walkSiblingTree(records, current.childId, (candidate) => {
      if (candidate.name.toLowerCase() === part.toLowerCase()) {
        match = candidate;
      }
    });
    if (!match) {
      return null;
    }
    current = match;
  }
  return current;
};
var loadMiniFat = (file, header, fat) => {
  if (header.miniFatSectorCount === 0 || header.miniFatStart === SECTOR_END) {
    return [];
  }
  const bytes = followSectorChain(file, header, fat, header.miniFatStart);
  const view = viewOf(bytes);
  const count = Math.floor(bytes.length / 4);
  const entries = [];
  for (let i = 0;i < count; i++) {
    entries.push(u32(view, i * 4));
  }
  return entries;
};
var followMiniChain = (container, miniFat, miniSectorBytes, start) => {
  if (start === SECTOR_END || start === SECTOR_FREE) {
    return new Uint8Array(0);
  }
  const parts = [];
  const seen = new Set;
  let sectorId = start;
  while (sectorId !== SECTOR_END) {
    if (seen.has(sectorId)) {
      throw new Error(`Mini sector chain loop at ${sectorId}`);
    }
    if (sectorId >= miniFat.length) {
      throw new Error(`Mini sector ${sectorId} outside MiniFAT`);
    }
    seen.add(sectorId);
    const offset = sectorId * miniSectorBytes;
    if (offset + miniSectorBytes > container.length) {
      throw new Error(`Mini sector ${sectorId} extends past mini stream`);
    }
    parts.push(container.subarray(offset, offset + miniSectorBytes));
    const next = miniFat[sectorId];
    if (next === undefined) {
      throw new Error(`MiniFAT missing link after mini sector ${sectorId}`);
    }
    sectorId = next;
  }
  return joinBytes(parts);
};
var openCompoundFile = (data) => {
  const file = data instanceof Uint8Array ? data : new Uint8Array(data);
  const header = readHeader(file);
  const fat = loadFat(file, header);
  const directory = loadDirectory(file, header, fat);
  const root = directory[0];
  if (!root || root.kind !== ENTRY_KIND.ROOT) {
    throw new Error("Compound file root entry missing");
  }
  const miniFat = loadMiniFat(file, header, fat);
  const miniContainer = root.byteLength > 0 && root.firstSector !== SECTOR_END ? followSectorChain(file, header, fat, root.firstSector).subarray(0, root.byteLength) : new Uint8Array(0);
  return {
    hasStream(absolutePath) {
      return resolvePath(directory, absolutePath)?.kind === ENTRY_KIND.STREAM;
    },
    readStream(absolutePath) {
      const entry = resolvePath(directory, absolutePath);
      if (!entry || entry.kind !== ENTRY_KIND.STREAM) {
        return null;
      }
      if (entry.byteLength < header.miniCutoff) {
        return followMiniChain(miniContainer, miniFat, header.miniSectorBytes, entry.firstSector).subarray(0, entry.byteLength);
      }
      return followSectorChain(file, header, fat, entry.firstSector).subarray(0, entry.byteLength);
    }
  };
};
var readEncryptedPackageStreams = (data) => {
  const file = data instanceof Uint8Array ? data : new Uint8Array(data);
  let reader;
  try {
    reader = openCompoundFile(file);
  } catch (cause) {
    throw new Error("Failed to parse encrypted OOXML compound file", { cause });
  }
  const encryptionInfo = reader.readStream("/EncryptionInfo");
  const encryptedPackage = reader.readStream("/EncryptedPackage");
  if (!encryptionInfo) {
    throw new Error("Compound file missing EncryptionInfo stream");
  }
  if (!encryptedPackage) {
    throw new Error("Compound file missing EncryptedPackage stream");
  }
  return { encryptionInfo, encryptedPackage };
};
var COMPOUND_FILE_CONTENTS = {
  encryptedPackage: "encrypted-package",
  otherFormat: "other-format",
  unreadable: "unreadable"
};
var compoundFileContents = (data) => {
  const inspected = Result.try(() => {
    const reader = openCompoundFile(data);
    return reader.hasStream("/EncryptionInfo") && reader.hasStream("/EncryptedPackage") ? COMPOUND_FILE_CONTENTS.encryptedPackage : COMPOUND_FILE_CONTENTS.otherFormat;
  });
  return inspected.isOk() ? inspected.value : COMPOUND_FILE_CONTENTS.unreadable;
};
export {
  COMPOUND_FILE_CONTENTS,
  compoundFileContents,
  openCompoundFile,
  readEncryptedPackageStreams
};
