// src/prosemirror/conversion/storyConversionOptions.ts
var storyConversionOptions = ({
  styles,
  theme,
  numbering
}) => ({
  ...styles == null ? {} : { styles },
  ...theme === undefined ? {} : { theme },
  ...numbering == null ? {} : { numbering }
});
export {
  storyConversionOptions
};
