import { createMDX } from 'fumadocs-mdx/next';

const withMDX = createMDX();

/** @type {import('next').NextConfig} */
const config = {
  output: 'export',
  // a package-lock.json higher up the disk would otherwise be taken as the workspace root
  turbopack: { root: import.meta.dirname },
  reactStrictMode: true,
  // GitHub Pages serves the site under /neramjs; set NEXT_PUBLIC_BASE_PATH='' for a domain root.
  basePath: process.env.NEXT_PUBLIC_BASE_PATH || undefined,
  // docs/index.html instead of docs.html, so any static host serves /docs/ without rewrites
  trailingSlash: true,
};

export default withMDX(config);
