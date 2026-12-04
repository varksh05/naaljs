# Contributing to neramjs

Thanks for helping. Bug reports with a failing example are the most useful thing you can send:
open an issue at https://github.com/varksh05/neramjs/issues.

## Library

Node 24 runs the TypeScript sources directly; the tests set `TZ=UTC` unless you pass another zone.

```bash
npm install
npm test          # runs the TypeScript sources directly, including every README example
npm run build     # dist/ with .js, .d.ts and minified builds
npm run test:dist # build, then run the tests against dist/
npm run bench     # speed benchmarks (npm i --no-save dayjs first to compare with Day.js)
npm run test:package  # pack, install in an empty project, check ESM, CommonJS, script tags, TypeScript and a bundler
npm run test:coverage # coverage report in coverage/lcov.info
```

Every README example with a `// → value` comment is checked by `test/readme.test.ts`.

## Docs site

The docs at https://varksh05.github.io/neramjs live in `website/` (Fumadocs on Next.js, static export).
Pushes to `main` publish them to GitHub Pages.

```bash
cd website
npm install
npm run dev              # http://localhost:3000, with the playground built from ../src
npm run check:examples   # runs every ```js block in content/docs against ../src
npm run build            # static site in website/out
```

A docs example with a `// → value` comment is an assertion, so the docs cannot drift from the library.
