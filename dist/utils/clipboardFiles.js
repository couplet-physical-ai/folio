// src/utils/clipboardFiles.ts
var INTERNAL_CLIPBOARD_TYPE = "application/x-stella-folio";
var CLIPBOARD_TYPES = {
  HTML: "text/html",
  PLAIN: "text/plain"
};
function getClipboardImageFiles(clipboardData) {
  if (!clipboardData) {
    return [];
  }
  const collectFromItems = () => {
    const items = clipboardData.items;
    if (!items || items.length === 0) {
      return [];
    }
    const files = [];
    for (const item of Array.from(items)) {
      if (item.kind !== "file") {
        continue;
      }
      if (!item.type.startsWith("image/")) {
        continue;
      }
      const file = item.getAsFile();
      if (file) {
        files.push(file);
      }
    }
    return files;
  };
  const collectFromFiles = () => {
    const clipboardFiles = clipboardData.files;
    if (!clipboardFiles || clipboardFiles.length === 0) {
      return [];
    }
    return Array.from(clipboardFiles).filter((file) => file.type.startsWith("image/"));
  };
  const candidates = collectFromItems();
  const files = candidates.length ? candidates : collectFromFiles();
  if (files.length <= 1) {
    return files;
  }
  const preferredTypes = [
    "image/png",
    "image/jpeg",
    "image/webp",
    "image/gif",
    "image/svg+xml",
    "image/bmp",
    "image/tiff"
  ];
  const pickBest = (group) => {
    let best = group[0];
    let bestRank = preferredTypes.indexOf(best.type);
    if (bestRank < 0) {
      bestRank = Number.MAX_SAFE_INTEGER;
    }
    for (const file of group.slice(1)) {
      let rank = preferredTypes.indexOf(file.type);
      if (rank < 0) {
        rank = Number.MAX_SAFE_INTEGER;
      }
      if (rank < bestRank) {
        best = file;
        bestRank = rank;
        continue;
      }
      if (rank === bestRank && file.size > best.size) {
        best = file;
      }
    }
    return best;
  };
  const groups = new Map;
  for (const file of files) {
    const rawName = file.name.trim();
    const baseName = rawName ? rawName.replace(/\.[^/.]+$/, "").toLowerCase() : "";
    const key = baseName || `size:${file.size}`;
    const bucket = groups.get(key);
    if (bucket) {
      bucket.push(file);
    } else {
      groups.set(key, [file]);
    }
  }
  const deduped = [];
  for (const group of groups.values()) {
    deduped.push(pickBest(group));
  }
  return deduped;
}
var ENGINE_CLIPBOARD_TYPES = [
  INTERNAL_CLIPBOARD_TYPE,
  CLIPBOARD_TYPES.HTML,
  CLIPBOARD_TYPES.PLAIN
];
var hasEngineClipboardContent = (clipboardData) => {
  if (!clipboardData.types || !clipboardData.getData) {
    return false;
  }
  const availableTypes = new Set(Array.from(clipboardData.types));
  for (const type of ENGINE_CLIPBOARD_TYPES) {
    if (!availableTypes.has(type)) {
      continue;
    }
    try {
      if (clipboardData.getData(type) !== "") {
        return true;
      }
    } catch {}
  }
  return false;
};
function getStandaloneClipboardImageFiles(clipboardData) {
  const imageFiles = getClipboardImageFiles(clipboardData);
  if (imageFiles.length === 0 || !clipboardData) {
    return imageFiles;
  }
  return hasEngineClipboardContent(clipboardData) ? [] : imageFiles;
}
export {
  CLIPBOARD_TYPES,
  INTERNAL_CLIPBOARD_TYPE,
  getClipboardImageFiles,
  getStandaloneClipboardImageFiles
};
