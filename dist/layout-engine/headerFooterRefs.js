// src/layout-engine/headerFooterRefs.ts
var resolveSectionRefs = (props, inherited, documentEvenAndOddHeaders) => {
  const refs = {
    ...inherited,
    evenAndOddHeaders: props.evenAndOddHeaders ?? documentEvenAndOddHeaders
  };
  if (props.titlePg !== undefined) {
    refs.titlePg = props.titlePg;
  }
  for (const ref of props.headerReferences ?? []) {
    if (ref.type === "default") {
      refs.headerDefault = ref.rId;
    } else if (ref.type === "first") {
      refs.headerFirst = ref.rId;
    } else {
      refs.headerEven = ref.rId;
    }
  }
  for (const ref of props.footerReferences ?? []) {
    if (ref.type === "default") {
      refs.footerDefault = ref.rId;
    } else if (ref.type === "first") {
      refs.footerFirst = ref.rId;
    } else {
      refs.footerEven = ref.rId;
    }
  }
  return refs;
};
var inheritedRefsFrom = (refs) => ({
  ...refs.headerDefault === undefined ? {} : { headerDefault: refs.headerDefault },
  ...refs.headerFirst === undefined ? {} : { headerFirst: refs.headerFirst },
  ...refs.headerEven === undefined ? {} : { headerEven: refs.headerEven },
  ...refs.footerDefault === undefined ? {} : { footerDefault: refs.footerDefault },
  ...refs.footerFirst === undefined ? {} : { footerFirst: refs.footerFirst },
  ...refs.footerEven === undefined ? {} : { footerEven: refs.footerEven }
});
var resolveSectionHeaderFooterRefs = (documentModel) => {
  const body = documentModel?.package.document;
  if (!body) {
    return;
  }
  const sections = [];
  if (body.sections && body.sections.length > 0) {
    sections.push(...body.sections.map(({ properties }) => properties));
  } else if (body.finalSectionProperties) {
    sections.push(body.finalSectionProperties);
  }
  if (sections.length === 0) {
    return;
  }
  const documentEvenAndOddHeaders = documentModel.package.settings?.evenAndOddHeaders === true;
  let inherited = {};
  return sections.map((props) => {
    const refs = resolveSectionRefs(props, inherited, documentEvenAndOddHeaders);
    inherited = inheritedRefsFrom(refs);
    return refs;
  });
};
export {
  resolveSectionHeaderFooterRefs
};
