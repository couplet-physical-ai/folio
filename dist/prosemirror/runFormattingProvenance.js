// src/prosemirror/runFormattingProvenance.ts
import { writableCopy } from "../types/documentModel.js";
import {
  RUN_FORMATTING_BOOLEAN_PROPERTIES,
  RUN_FORMATTING_PROPERTY_SPECS,
  RUN_FORMATTING_VALUE_PROPERTIES
} from "./schema/marks.js";
var isRunFormattingProperty = (property) => Object.hasOwn(RUN_FORMATTING_PROPERTY_SPECS, property);
var hasAuthoredRunFormattingProvenance = ({
  _authoredOff,
  _authoredOn,
  _authoredValues
}) => Array.isArray(_authoredOn) || Array.isArray(_authoredOff) || _authoredValues != null && Object.keys(_authoredValues).length > 0;
var hasRunFormattingOverrideAttrs = (attrs) => {
  if (hasAuthoredRunFormattingProvenance(attrs)) {
    return true;
  }
  return Object.values(attrs).some((value) => {
    if (Array.isArray(value)) {
      return value.length > 0;
    }
    if (typeof value === "object" && value !== null) {
      return Object.keys(value).length > 0;
    }
    return value !== null && value !== undefined;
  });
};
var authoredRunFormattingFromAttrs = (attrs) => {
  if (!hasAuthoredRunFormattingProvenance(attrs)) {
    return;
  }
  const formatting = {};
  for (const property of attrs._authoredOn ?? []) {
    Reflect.set(formatting, property, true);
  }
  for (const property of attrs._authoredOff ?? []) {
    Reflect.set(formatting, property, false);
  }
  for (const [property, value] of Object.entries(attrs._authoredValues ?? {})) {
    if (value !== undefined && isRunFormattingProperty(property)) {
      Reflect.set(formatting, property, typeof value === "object" && value !== null ? writableCopy(value) : value);
    }
  }
  return formatting;
};
var withAuthoredRunFormatting = (attrs, formatting) => {
  const authoredOn = [];
  const authoredOff = [];
  const authoredValues = {};
  for (const property of RUN_FORMATTING_BOOLEAN_PROPERTIES) {
    const value = formatting?.[property];
    if (value === true) {
      authoredOn.push(property);
    } else if (value === false) {
      authoredOff.push(property);
    }
  }
  for (const property of RUN_FORMATTING_VALUE_PROPERTIES) {
    const value = formatting?.[property];
    if (value !== undefined) {
      Reflect.set(authoredValues, property, value);
    }
  }
  const next = { ...attrs };
  delete next._authoredOn;
  delete next._authoredOff;
  delete next._authoredValues;
  if (authoredOn.length > 0) {
    next._authoredOn = authoredOn;
  }
  if (authoredOff.length > 0) {
    next._authoredOff = authoredOff;
  }
  if (Object.keys(authoredValues).length > 0) {
    next._authoredValues = authoredValues;
  }
  if (authoredOn.length === 0 && authoredOff.length === 0 && Object.keys(authoredValues).length === 0) {
    next._authoredOn = [];
  }
  return next;
};
export {
  authoredRunFormattingFromAttrs,
  hasAuthoredRunFormattingProvenance,
  hasRunFormattingOverrideAttrs,
  withAuthoredRunFormatting
};
