// src/canonical/canonicalInlineGaps.ts
var SLOTS = 4;
var POSITION = 0;
var ZERO_WIDTH_BEFORE = 1;
var FIRST = 2;
var LAST = 3;
var EMPTY = -1;

class CanonicalInlineGaps {
  flat;
  more = new Map;
  constructor(offsets) {
    this.flat = new Int32Array(offsets * SLOTS).fill(EMPTY);
  }
  get offsets() {
    return this.flat.length / SLOTS;
  }
  add(offset, position, zeroWidthBefore, preferred) {
    if (!Number.isInteger(offset) || offset < 0 || offset >= this.offsets)
      return false;
    const at = offset * SLOTS;
    const flat = this.flat;
    if (flat[at + POSITION] === EMPTY) {
      flat[at + POSITION] = position;
      flat[at + ZERO_WIDTH_BEFORE] = zeroWidthBefore;
      flat[at + FIRST] = zeroWidthBefore;
      flat[at + LAST] = zeroWidthBefore;
      return true;
    }
    if (flat[at + POSITION] === position) {
      flat[at + FIRST] = Math.min(flat[at + FIRST] ?? 0, zeroWidthBefore);
      flat[at + LAST] = Math.max(flat[at + LAST] ?? 0, zeroWidthBefore);
      const kept = flat[at + ZERO_WIDTH_BEFORE] ?? 0;
      const target = preferred();
      if (Math.abs(zeroWidthBefore - target) < Math.abs(kept - target))
        flat[at + ZERO_WIDTH_BEFORE] = zeroWidthBefore;
      return true;
    }
    const more = this.more.get(offset);
    const known = more?.find((entry) => entry.position === position);
    if (known === undefined) {
      const entry = {
        position,
        zeroWidthBefore,
        first: zeroWidthBefore,
        last: zeroWidthBefore
      };
      if (more === undefined)
        this.more.set(offset, [entry]);
      else
        more.push(entry);
      return true;
    }
    known.first = Math.min(known.first, zeroWidthBefore);
    known.last = Math.max(known.last, zeroWidthBefore);
    const target = preferred();
    if (Math.abs(zeroWidthBefore - target) < Math.abs(known.zeroWidthBefore - target))
      known.zeroWidthBefore = zeroWidthBefore;
    return true;
  }
  hasEmptyOffset() {
    for (let offset = 0;offset < this.offsets; offset += 1)
      if (this.flat[offset * SLOTS + POSITION] === EMPTY)
        return true;
    return false;
  }
  at(offset) {
    if (!Number.isInteger(offset) || offset < 0 || offset >= this.offsets)
      return;
    const at = offset * SLOTS;
    const flat = this.flat;
    const position = flat[at + POSITION] ?? EMPTY;
    if (position === EMPTY)
      return [];
    const head = {
      position,
      zeroWidthBefore: flat[at + ZERO_WIDTH_BEFORE] ?? 0,
      first: flat[at + FIRST] ?? 0,
      last: flat[at + LAST] ?? 0
    };
    const more = this.more.get(offset);
    return more === undefined ? [head] : [
      head,
      ...more.map((entry) => ({
        position: entry.position,
        zeroWidthBefore: entry.zeroWidthBefore,
        first: entry.first,
        last: entry.last
      }))
    ];
  }
  offsetOf(position) {
    const flat = this.flat;
    const hasMore = this.more.size > 0;
    for (let offset = 0;offset < this.offsets; offset += 1) {
      if (flat[offset * SLOTS + POSITION] === position)
        return offset;
      if (hasMore && this.more.get(offset)?.some((entry) => entry.position === position))
        return offset;
    }
    return -1;
  }
  toBoundaries() {
    return Array.from({ length: this.offsets }, (_, offset) => (this.at(offset) ?? []).map(({ position, zeroWidthBefore }) => ({
      position,
      zeroWidthBefore
    })));
  }
  toSeams() {
    return Array.from({ length: this.offsets }, (_, offset) => (this.at(offset) ?? []).map(({ first, last }) => ({ first, last })));
  }
}
export {
  CanonicalInlineGaps
};
