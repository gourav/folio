# foliate-js (vendored)

Source: https://github.com/johnfactotum/foliate-js
Commit: 78914aef4466eb960965702401634c2cb348e9b1 (MIT, see LICENSE)

Copied unmodified, except:
- `paginator.js` `#scrollTo` clears `#justAnchored` when the position does not change;
  otherwise scrolled mode ignores the reader's first scroll.
- `pdf.js` is a stub (pdfjs is not vendored); Folio only supports EPUB.
- `vendor/pdfjs`, `ui/`, `tests/`, `rollup/`, `reader.*` are omitted.
