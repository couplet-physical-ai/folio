// src/utils/htmlComments.ts
var htmlCommentEnd = (html, start) => {
  if (html[start + 4] === ">") {
    return start + 5;
  }
  if (html[start + 4] === "-" && html[start + 5] === ">") {
    return start + 6;
  }
  const end = html.indexOf("-->", start + 4);
  return end === -1 ? null : end + 3;
};
export {
  htmlCommentEnd
};
