// src/prosemirror/imagePictureNames.ts
var PICTURE_NAME_DOM_ATTRIBUTES = {
  name: "data-picture-name",
  alt: "data-picture-alt",
  title: "data-picture-title"
};
var pictureNamesFromDom = (element) => Object.fromEntries(Object.entries(PICTURE_NAME_DOM_ATTRIBUTES).flatMap(([key, attribute]) => {
  const value = element.getAttribute(attribute);
  return value === null ? [] : [[key, value]];
}));
var pictureNamesDomAttrs = (names) => {
  const values = new Map(Object.entries(names ?? {}));
  return Object.fromEntries(Object.entries(PICTURE_NAME_DOM_ATTRIBUTES).flatMap(([key, attribute]) => {
    const value = values.get(key);
    return value === undefined ? [] : [[attribute, value]];
  }));
};
export {
  PICTURE_NAME_DOM_ATTRIBUTES,
  pictureNamesDomAttrs,
  pictureNamesFromDom
};
