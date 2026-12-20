// src/ai-edits/numberingStyleLinks.ts
var detachAbstractStyleLinks = (abstract, isDefined) => {
  const { abstractNumId } = abstract;
  const links = [];
  const { styleLink, numStyleLink, ...rest } = abstract;
  const levels = abstract.levels.map((level) => {
    if (level.pStyle === undefined || isDefined(level.pStyle))
      return level;
    links.push({
      slot: "level",
      abstractNumId,
      ilvl: level.ilvl,
      styleId: level.pStyle
    });
    const { pStyle: _pStyle, ...detached } = level;
    return detached;
  });
  const keepStyleLink = styleLink === undefined || isDefined(styleLink);
  const keepNumStyleLink = numStyleLink === undefined || isDefined(numStyleLink);
  if (!keepStyleLink)
    links.push({ slot: "styleLink", abstractNumId, styleId: styleLink });
  if (!keepNumStyleLink)
    links.push({ slot: "numStyleLink", abstractNumId, styleId: numStyleLink });
  return {
    abstract: {
      ...rest,
      ...keepStyleLink && styleLink !== undefined && { styleLink },
      ...keepNumStyleLink && numStyleLink !== undefined && { numStyleLink },
      levels
    },
    links
  };
};
var detachInstanceStyleLinks = (instance, isDefined) => {
  const links = [];
  if (instance.levelOverrides === undefined)
    return { instance, links };
  const levelOverrides = instance.levelOverrides.map((override) => {
    const pStyle = override.lvl?.pStyle;
    if (override.lvl === undefined || pStyle === undefined || isDefined(pStyle))
      return override;
    links.push({
      slot: "override",
      numId: instance.numId,
      ilvl: override.ilvl,
      styleId: pStyle
    });
    const { pStyle: _pStyle, ...lvl } = override.lvl;
    return { ...override, lvl };
  });
  return { instance: { ...instance, levelOverrides }, links };
};
var reattachNumberingStyleLinks = (numbering, links, resolve) => {
  const abstractLinks = new Map;
  const levelLinks = new Map;
  const overrideLinks = new Map;
  for (const link of links) {
    const styleId = resolve(link.styleId);
    if (styleId === undefined)
      continue;
    switch (link.slot) {
      case "styleLink":
      case "numStyleLink": {
        const entry = abstractLinks.get(link.abstractNumId) ?? {};
        entry[link.slot] = styleId;
        abstractLinks.set(link.abstractNumId, entry);
        break;
      }
      case "level":
        levelLinks.set(`${link.abstractNumId}:${link.ilvl}`, styleId);
        break;
      case "override":
        overrideLinks.set(`${link.numId}:${link.ilvl}`, styleId);
        break;
      default: {
        const unreachable = link;
        return unreachable;
      }
    }
  }
  if (abstractLinks.size === 0 && levelLinks.size === 0 && overrideLinks.size === 0)
    return numbering;
  return {
    ...numbering,
    abstractNums: numbering.abstractNums.map((abstract) => ({
      ...abstract,
      ...abstractLinks.get(abstract.abstractNumId),
      levels: abstract.levels.map((level) => {
        const pStyle = levelLinks.get(`${abstract.abstractNumId}:${level.ilvl}`);
        return pStyle === undefined ? level : { ...level, pStyle };
      })
    })),
    nums: numbering.nums.map((instance) => instance.levelOverrides === undefined ? instance : {
      ...instance,
      levelOverrides: instance.levelOverrides.map((override) => {
        const pStyle = overrideLinks.get(`${instance.numId}:${override.ilvl}`);
        return pStyle === undefined || override.lvl === undefined ? override : { ...override, lvl: { ...override.lvl, pStyle } };
      })
    })
  };
};
export {
  detachAbstractStyleLinks,
  detachInstanceStyleLinks,
  reattachNumberingStyleLinks
};
