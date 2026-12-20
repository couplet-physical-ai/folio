// src/content-controls/index.ts
import {
  ContentControlBoundError,
  ContentControlLockedError,
  ContentControlTypeError
} from "./errors.js";
import {
  findContentControl,
  findContentControls,
  getContentControlText
} from "./findContentControls.js";
import {
  removeContentControl,
  setContentControlContent,
  setContentControlValue
} from "./mutateContentControls.js";
export {
  ContentControlBoundError,
  ContentControlLockedError,
  ContentControlTypeError,
  findContentControl,
  findContentControls,
  getContentControlText,
  removeContentControl,
  setContentControlContent,
  setContentControlValue
};
