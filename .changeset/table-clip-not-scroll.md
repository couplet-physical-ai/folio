---
"@stll/folio-core": patch
---

A table clips its rules without being a scroll container, so a browser scrolling a cell into view (find in page, a scripted click) no longer shifts the table and cuts off the first row's top rule.
