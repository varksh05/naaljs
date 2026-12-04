# neram-web

Documentation site for [neramjs](https://github.com/varksh05/neramjs), built with [Fumadocs](https://fumadocs.dev)
on Next.js and exported as a static site.

```bash
npm install
npm run dev             # http://localhost:3000
npm run build           # static site in out/
npm run check:examples  # run every docs example against ../neram/src
npm run check           # type check + examples
```

- Pages live in `content/docs/*.mdx`; the sidebar order is `content/docs/meta.json`.
- Every ```` ```js ```` block is executed by `check:examples`, and each `// → value` comment is asserted, so
  outputs shown in the docs are real. It expects the neramjs repository at `../neram` (override with `NERAM_DIR`).
- Site name, URL and repository links are in `lib/shared.ts`.
- The playground (`/playground`) runs code in a Web Worker against a browser bundle of neramjs in
  `public/playground/lib`. `npm run dev` and `npm run build` rebuild that bundle from `../neram` first; the
  bundle is committed so the site also builds without `../neram`. Examples are in `lib/playground/examples.ts`.
