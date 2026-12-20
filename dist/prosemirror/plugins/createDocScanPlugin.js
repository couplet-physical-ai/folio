// src/prosemirror/plugins/createDocScanPlugin.ts
import { Plugin } from "prosemirror-state";
var SET_META = "set";
var createDocScanPlugin = ({
  key,
  initialConfig,
  scan,
  onRangesChange
}) => {
  const spec = {
    key: key.createKey(),
    state: {
      init(_config, instance) {
        return {
          config: initialConfig,
          ranges: scan(instance.doc, initialConfig)
        };
      },
      apply(tr, prev, _oldState, newState) {
        const setMeta = tr.getMeta(key);
        if (setMeta?.type === SET_META) {
          return {
            config: setMeta.config,
            ranges: scan(newState.doc, setMeta.config)
          };
        }
        if (tr.docChanged) {
          return {
            config: prev.config,
            ranges: scan(newState.doc, prev.config)
          };
        }
        return prev;
      }
    }
  };
  if (onRangesChange) {
    spec.view = (view) => {
      let last = key.getState(view.state)?.ranges;
      if (last) {
        onRangesChange(last);
      }
      return {
        update(updatedView) {
          const next = key.getState(updatedView.state)?.ranges;
          if (next && next !== last) {
            last = next;
            onRangesChange(next);
          }
        },
        destroy() {
          onRangesChange([]);
        }
      };
    };
  }
  return new Plugin(spec);
};
var setDocScanConfigMeta = (key, config) => ({ key, payload: { type: SET_META, config } });
var getDocScanRanges = (key, state) => key.getState(state)?.ranges ?? [];
export {
  createDocScanPlugin,
  getDocScanRanges,
  setDocScanConfigMeta
};
