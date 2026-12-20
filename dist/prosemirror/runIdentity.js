// src/prosemirror/runIdentity.ts
var RUN_IDENTITY_ATTRIBUTE = "data-docx-run-identity";
var RUN_IDENTITY_MARK_NAME = "runIdentity";
var preservedAttribute = ({
  namespace,
  name,
  value
}) => namespace === undefined ? { name, value } : { namespace, name, value };
var preservedMarkup = ({ children }) => ({
  children: (children ?? []).map(({ index, xml }) => ({ index, xml }))
});
var runIdentityAttrs = (id, { preservedAttributes, preserved, emptyFormatting } = {}) => {
  const attrs = { id };
  if (preservedAttributes && preservedAttributes.length > 0) {
    attrs.preservedAttributes = preservedAttributes.map(preservedAttribute);
  }
  if (preserved && (preserved.children?.length ?? 0) > 0) {
    attrs.preserved = preservedMarkup(preserved);
  }
  if (emptyFormatting) {
    attrs.emptyFormatting = true;
  }
  return attrs;
};
var hasRunIdentityPayload = ({
  preservedAttributes,
  preserved,
  emptyFormatting
}) => (preservedAttributes?.length ?? 0) > 0 || (preserved?.children?.length ?? 0) > 0 || emptyFormatting === true;
export {
  RUN_IDENTITY_ATTRIBUTE,
  RUN_IDENTITY_MARK_NAME,
  hasRunIdentityPayload,
  runIdentityAttrs
};
