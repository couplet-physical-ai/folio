// src/managers/FindReplaceManager.ts
var getAdjacentFindIndex = (currentIndex, totalCount, direction) => {
  if (totalCount <= 0) {
    return 0;
  }
  if (direction === "previous") {
    return currentIndex === 0 ? totalCount - 1 : currentIndex - 1;
  }
  return (currentIndex + 1) % totalCount;
};

class FindReplaceManager {
  result = null;
  getResult() {
    return this.result;
  }
  clear() {
    this.result = null;
  }
  setMatches(matches, currentIndex = 0) {
    this.result = {
      matches,
      totalCount: matches.length,
      currentIndex: Math.max(0, Math.min(currentIndex, matches.length - 1))
    };
    return this.result;
  }
  navigate(direction) {
    const result = this.result;
    if (!result || result.matches.length === 0) {
      return null;
    }
    const index = getAdjacentFindIndex(result.currentIndex, result.matches.length, direction);
    this.result = { ...result, currentIndex: index };
    const match = result.matches[index];
    return match ? { match, index } : null;
  }
  goTo(index) {
    const result = this.result;
    if (!result || index < 0 || index >= result.matches.length) {
      return null;
    }
    const match = result.matches.at(index);
    if (!match) {
      return null;
    }
    this.result = { ...result, currentIndex: index };
    return { match, index };
  }
}
export {
  FindReplaceManager,
  getAdjacentFindIndex
};
