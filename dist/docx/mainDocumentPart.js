// src/docx/mainDocumentPart.ts
import { readDocxZip, ZipArchive } from "@stll/docx-core/zip";
import { resolvePackageRelationshipTarget } from "./packageParts.js";
var STANDARD_PATH = "word/document.xml";
var STANDARD_RELATIONSHIPS_PATH = "word/_rels/document.xml.rels";
var PACKAGE_RELATIONSHIPS_PATH = "_rels/.rels";
var CONTENT_TYPES_PATH = "[content_types].xml";
var OFFICE_DOCUMENT_TYPE = /\/officeDocument["']/u;
var WORD_MAIN_CONTENT_TYPE = /wordprocessingml\.[a-z.]*main\+xml/iu;
var zipPartReader = (zip) => ({
  paths: () => zip.paths(),
  text: async (path) => await zip.entry(path)?.text()
});
var entryNamed = (source, lowerPath) => source.paths().find((path) => path.toLowerCase() === lowerPath);
var directoryOf = (part) => {
  const slash = part.lastIndexOf("/");
  return part.slice(0, slash + 1);
};
var relationshipsPathOf = (part) => {
  const slash = part.lastIndexOf("/");
  return `${part.slice(0, slash + 1)}_rels/${part.slice(slash + 1)}.rels`;
};
var absolutePartPath = (directory, relative) => {
  const segments = [];
  for (const segment of `${directory}${relative}`.split("/")) {
    if (segment === "..")
      segments.pop();
    else if (segment !== "" && segment !== ".")
      segments.push(segment);
  }
  return `/${segments.join("/")}`;
};
var escapeForRegExp = (text) => text.replaceAll(/[.*+?^${}()|[\]\\]/gu, String.raw`\$&`);
var targetOf = (element) => /\bTarget\s*=\s*["']([^"']+)["']/u.exec(element)?.[1] ?? null;
var declaredMainDocument = async (reader) => {
  const packagePath = entryNamed(reader, PACKAGE_RELATIONSHIPS_PATH);
  if (packagePath === undefined)
    return;
  const packageXml = await reader.text(packagePath);
  if (packageXml === undefined)
    return;
  const relationship = [
    ...packageXml.matchAll(/<(?:\w+:)?Relationship\b[^>]*>/gu)
  ].map(([element]) => element).find((element) => OFFICE_DOCUMENT_TYPE.test(element));
  const target = relationship && targetOf(relationship);
  if (!relationship || !target)
    return;
  const lowerPath = resolvePackageRelationshipTarget(target, PACKAGE_RELATIONSHIPS_PATH);
  if (lowerPath === undefined)
    return;
  const part = entryNamed(reader, lowerPath);
  if (part === undefined)
    return;
  return { packagePath, packageXml, relationship, part };
};
var mainDocumentPartPath = async (source) => (await declaredMainDocument(source instanceof ZipArchive ? zipPartReader(source) : source))?.part;
var overrideFor = (part) => new RegExp(String.raw`<(?:\w+:)?Override\b[^>]*PartName\s*=\s*["']/${escapeForRegExp(part)}["'][^>]*>`, "iu");
var RELATIONSHIP_ELEMENT = /<(?:\w+:)?Relationship\b[^>]*>/gu;
var EXTERNAL_TARGET = /TargetMode\s*=\s*["']External["']/iu;
var movePart = async ({
  zip,
  contentTypes,
  from,
  to
}) => {
  const bytes = await zip.entry(from)?.bytes();
  if (bytes === undefined)
    return;
  const relationshipsPath = entryNamed(zip, relationshipsPathOf(from).toLowerCase());
  const relationships = relationshipsPath === undefined ? undefined : await zip.entry(relationshipsPath)?.text();
  const directory = directoryOf(from);
  const anchored = relationships === undefined || directory === directoryOf(to) ? relationships : relationships.replaceAll(RELATIONSHIP_ELEMENT, (element) => EXTERNAL_TARGET.test(element) ? element : element.replace(/\bTarget\s*=\s*(["'])(?!\/)([^"']+)\1/u, (_match, quote, relative) => {
    const absolute = absolutePartPath(directory, relative);
    return `Target=${quote}${absolute}${quote}`;
  }));
  zip.delete(from);
  if (relationshipsPath !== undefined)
    zip.delete(relationshipsPath);
  const replaced = entryNamed(zip, to.toLowerCase());
  if (replaced !== undefined)
    zip.delete(replaced);
  const replacedRelationships = entryNamed(zip, relationshipsPathOf(to).toLowerCase());
  if (replacedRelationships !== undefined)
    zip.delete(replacedRelationships);
  zip.set(to, bytes);
  if (anchored !== undefined)
    zip.set(relationshipsPathOf(to), anchored);
  const declared = overrideFor(from).exec(contentTypes)?.[0];
  const withoutReplaced = contentTypes.replace(overrideFor(to), "");
  return declared === undefined ? withoutReplaced : withoutReplaced.replace(overrideFor(from), declared.replace(/PartName\s*=\s*(["'])[^"']+\1/u, `PartName="/${to}"`));
};
var moveMainDocument = async (zip, contentTypesPath) => {
  const declaredMain = await declaredMainDocument(zipPartReader(zip));
  if (declaredMain === undefined || declaredMain.part.toLowerCase() === STANDARD_PATH)
    return false;
  const contentTypes = await zip.entry(contentTypesPath)?.text();
  if (contentTypes === undefined)
    return false;
  const { packagePath, packageXml, relationship, part } = declaredMain;
  const declared = overrideFor(part).exec(contentTypes)?.[0];
  if (declared === undefined || !WORD_MAIN_CONTENT_TYPE.test(declared)) {
    return false;
  }
  const moved = await movePart({
    zip,
    contentTypes,
    from: part,
    to: STANDARD_PATH
  });
  if (moved === undefined)
    return false;
  zip.set(packagePath, packageXml.replace(relationship, relationship.replace(/\bTarget\s*=\s*(["'])[^"']+\1/u, `Target="${STANDARD_PATH}"`)));
  zip.set(contentTypesPath, moved);
  return true;
};
var TRANSITIONAL_RELATIONSHIPS = "http://schemas.openxmlformats.org/officeDocument/2006/relationships/";
var STRICT_RELATIONSHIPS = "http://purl.oclc.org/ooxml/officeDocument/relationships/";
var OFFICE_EXTENSION_RELATIONSHIPS = "http://schemas.microsoft.com/office/";
var STANDARD_RELATED_PARTS = [
  ...[
    ["styles", "word/styles.xml"],
    ["numbering", "word/numbering.xml"],
    ["settings", "word/settings.xml"],
    ["webSettings", "word/webSettings.xml"],
    ["fontTable", "word/fontTable.xml"],
    ["theme", "word/theme/theme1.xml"],
    ["footnotes", "word/footnotes.xml"],
    ["endnotes", "word/endnotes.xml"],
    ["comments", "word/comments.xml"]
  ].map(([name, path]) => ({
    types: [
      `${TRANSITIONAL_RELATIONSHIPS}${name}`,
      `${STRICT_RELATIONSHIPS}${name}`
    ],
    path
  })),
  {
    types: [
      `${OFFICE_EXTENSION_RELATIONSHIPS}2011/relationships/commentsExtended`
    ],
    path: "word/commentsExtended.xml"
  },
  {
    types: [
      `${OFFICE_EXTENSION_RELATIONSHIPS}2016/09/relationships/commentsIds`
    ],
    path: "word/commentsIds.xml"
  },
  {
    types: [
      `${OFFICE_EXTENSION_RELATIONSHIPS}2018/08/relationships/commentsExtensible`
    ],
    path: "word/commentsExtensible.xml"
  },
  {
    types: [`${OFFICE_EXTENSION_RELATIONSHIPS}2011/relationships/people`],
    path: "word/people.xml"
  }
];
var typeOf = (element) => /\bType\s*=\s*["']([^"']+)["']/u.exec(element)?.[1] ?? null;
var mainTargetPath = (target) => (target.startsWith("/") ? absolutePartPath("", target.slice(1)) : absolutePartPath(directoryOf(STANDARD_PATH), target)).slice(1);
var moveRelatedParts = async (zip, contentTypesPath) => {
  const relationshipsPath = entryNamed(zip, STANDARD_RELATIONSHIPS_PATH);
  if (relationshipsPath === undefined)
    return false;
  const relationships = await zip.entry(relationshipsPath)?.text();
  let contentTypes = await zip.entry(contentTypesPath)?.text();
  if (relationships === undefined || contentTypes === undefined)
    return false;
  const elements = [...relationships.matchAll(RELATIONSHIP_ELEMENT)].map(([element]) => element).filter((element) => !EXTERNAL_TARGET.test(element));
  const named = new Set(elements.flatMap((element) => {
    const target = targetOf(element);
    return target === null ? [] : [mainTargetPath(target).toLowerCase()];
  }));
  let rewritten = relationships;
  for (const { types, path } of STANDARD_RELATED_PARTS) {
    const element = elements.find((candidate) => types.includes(typeOf(candidate) ?? ""));
    const target = element === undefined ? null : targetOf(element);
    if (element === undefined || target === null)
      continue;
    const from = entryNamed(zip, mainTargetPath(target).toLowerCase());
    if (from === undefined || from.toLowerCase() === path.toLowerCase()) {
      continue;
    }
    if (named.has(path.toLowerCase()))
      continue;
    const moved = await movePart({ zip, contentTypes, from, to: path });
    if (moved === undefined)
      continue;
    contentTypes = moved;
    named.add(path.toLowerCase());
    rewritten = rewritten.replace(element, element.replace(/\bTarget\s*=\s*(["'])[^"']+\1/u, `Target="${path.slice(directoryOf(STANDARD_PATH).length)}"`));
  }
  if (rewritten === relationships)
    return false;
  zip.set(relationshipsPath, rewritten);
  zip.set(contentTypesPath, contentTypes);
  return true;
};
var moveToStandardPartPaths = async (zip) => {
  const contentTypesPath = entryNamed(zip, CONTENT_TYPES_PATH);
  if (contentTypesPath === undefined)
    return false;
  const movedMain = await moveMainDocument(zip, contentTypesPath);
  if ((await mainDocumentPartPath(zip))?.toLowerCase() !== STANDARD_PATH) {
    return movedMain;
  }
  const movedRelated = await moveRelatedParts(zip, contentTypesPath);
  return movedMain || movedRelated;
};
var readPackageForSave = async (bytes) => {
  const zip = await readDocxZip(bytes);
  await moveToStandardPartPaths(zip);
  return zip;
};
export {
  mainDocumentPartPath,
  moveToStandardPartPaths,
  readPackageForSave
};
