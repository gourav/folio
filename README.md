# Folio

A private, in-browser EPUB reader. Upload an EPUB and read it with Kindle-style
paging, themes (White, Green, Sepia, Black), your own font, size, line height and
paragraph spacing (per book), reading progress, and highlights. Everything stays in
the browser (IndexedDB); there is no backend.

- **Rendering:** [foliate-js](https://github.com/johnfactotum/foliate-js), vendored in
  `src/vendor/foliate-js` (see `VENDOR.md` there).
- **Publisher styling is ignored on purpose.** Each section is sanitized before it loads
  (`src/reader/sanitize.ts`): scripts and CSS are blocked, inline styles and legacy
  presentational tags are dropped, and Folio's own stylesheet (`src/reader/themes.ts`)
  controls colors, fonts and sizes.
- **Quotes** copy as `“text” — Title, Author`.

## Develop

```sh
npm install
npm run dev        # http://localhost:5173
npm test           # unit tests (Vitest)
npm run e2e        # end-to-end tests (Playwright, uses the installed Chrome)
npm run lint
npm run build
```

Fonts: Bitter (from the author's earlier Mahesh project), Literata and Open Sans for the
reader; Inter for the interface. The logo is an "F" on a folded page, in `src/assets/folio-logo.svg`.
