// src/layout-engine/measure/contentHash.ts
var C1 = 597399067;
var C2 = 2869860233;
var C3 = 951274213;
var C4 = 2716044179;
var rotl = (value, by) => value << by | value >>> 32 - by;
var fmix = (value) => {
  let h = value;
  h ^= h >>> 16;
  h = Math.imul(h, 2246822507);
  h ^= h >>> 13;
  h = Math.imul(h, 3266489909);
  h ^= h >>> 16;
  return h;
};
var word = (text, at) => (at < text.length ? text.charCodeAt(at) : 0) | (at + 1 < text.length ? text.charCodeAt(at + 1) << 16 : 0);
var mixK1 = (k) => Math.imul(rotl(Math.imul(k, C1), 15), C2);
var mixK2 = (k) => Math.imul(rotl(Math.imul(k, C2), 16), C3);
var mixK3 = (k) => Math.imul(rotl(Math.imul(k, C3), 17), C4);
var mixK4 = (k) => Math.imul(rotl(Math.imul(k, C4), 18), C1);
var hex = (value) => (value >>> 0).toString(16).padStart(8, "0");
var contentHash128 = (text) => {
  let h1 = 0;
  let h2 = 0;
  let h3 = 0;
  let h4 = 0;
  const length = text.length;
  const blocks = length - length % 8;
  for (let at = 0;at < blocks; at += 8) {
    h1 ^= mixK1(word(text, at));
    h1 = Math.imul(rotl(h1, 19) + h2, 5) + 1444728091 | 0;
    h2 ^= mixK2(word(text, at + 2));
    h2 = Math.imul(rotl(h2, 17) + h3, 5) + 197830471 | 0;
    h3 ^= mixK3(word(text, at + 4));
    h3 = Math.imul(rotl(h3, 15) + h4, 5) + 2530024501 | 0;
    h4 ^= mixK4(word(text, at + 6));
    h4 = Math.imul(rotl(h4, 13) + h1, 5) + 850148119 | 0;
  }
  const tail = length - blocks;
  if (tail > 6)
    h4 ^= mixK4(word(text, blocks + 6));
  if (tail > 4)
    h3 ^= mixK3(word(text, blocks + 4));
  if (tail > 2)
    h2 ^= mixK2(word(text, blocks + 2));
  if (tail > 0)
    h1 ^= mixK1(word(text, blocks));
  const bytes = length * 2;
  h1 ^= bytes;
  h2 ^= bytes;
  h3 ^= bytes;
  h4 ^= bytes;
  h1 = h1 + h2 + h3 + h4 | 0;
  h2 = h2 + h1 | 0;
  h3 = h3 + h1 | 0;
  h4 = h4 + h1 | 0;
  h1 = fmix(h1);
  h2 = fmix(h2);
  h3 = fmix(h3);
  h4 = fmix(h4);
  h1 = h1 + h2 + h3 + h4 | 0;
  h2 = h2 + h1 | 0;
  h3 = h3 + h1 | 0;
  h4 = h4 + h1 | 0;
  return hex(h1) + hex(h2) + hex(h3) + hex(h4);
};
export {
  contentHash128
};
