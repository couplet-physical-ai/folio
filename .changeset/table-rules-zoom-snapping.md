---
"@stll/folio-core": patch
---

Table rules no longer vanish at zooms other than 100% and 50%: the zoom-aware floor is a whole number of device pixels of the unscaled page, so the engine's pixel snapping cannot shrink a rule under one screen pixel (a row's bottom rule, the last row's included, went missing at fit-width on a phone).
