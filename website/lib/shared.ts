import { createGetUrl } from 'fumadocs-core/source';

export const appName = 'neramjs';
/** Set by the GitHub Pages build ('/neramjs'); empty when the site is served from a domain root. */
export const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? '';
/** Where the site lives. Switch to https://neramjs.io once the domain is set up. */
export const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://varksh05.github.io/neramjs';
export const docsRoute = '/docs';
export const docsImageRoute = '/og/docs';

/** The library's repository. */
export const gitConfig = {
  user: 'varksh05',
  repo: 'neramjs',
  branch: 'main',
};

export const repoUrl = `https://github.com/${gitConfig.user}/${gitConfig.repo}`;

const getImageUrl = createGetUrl(docsImageRoute);

export function getPageImageUrl(page: { slugs: string[]; locale?: string }) {
  const segments = [...page.slugs, 'image.png'];

  return { segments, url: getImageUrl(segments, page.locale) };
}
