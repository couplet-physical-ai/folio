// src/controller/latestRequestGate.ts
var createLatestRequestGate = () => {
  let current = Symbol();
  return {
    begin: () => {
      const request = Symbol();
      current = request;
      return () => current === request;
    },
    invalidate: () => {
      current = Symbol();
    }
  };
};
export {
  createLatestRequestGate
};
