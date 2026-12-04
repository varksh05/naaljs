import { createGetUrl } from 'fumadocs-core/source';

export const appName = 'neramjs';
/** Empty when the site is served from a domain root (Vercel); set it to host under a sub-path. */
export const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? '';
/**
 * Where the site lives: NEXT_PUBLIC_SITE_URL if set, else the Vercel project's production domain
 * (Vercel sets NEXT_PUBLIC_VERCEL_PROJECT_PRODUCTION_URL for Next.js builds, e.g. 'neramjs.vercel.app').
 */
export const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ||
  (process.env.NEXT_PUBLIC_VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.NEXT_PUBLIC_VERCEL_PROJECT_PRODUCTION_URL}`
    : 'http://localhost:3000');
export const docsRoute = '/docs';
export const docsImageRoute = '/og/docs';

/** The library's repository. */
export const gitConfig = {
  user: 'varksh05',
  repo: 'neramjs',
  branch: 'main',
};

export const repoUrl = `https://github.com/${gitConfig.user}/${gitConfig.repo}`;
export const npmUrl = 'https://www.npmjs.com/package/neramjs';

/** The author, as shown on the home page. Public GitHub profile details only. */
export const author = {
  name: 'Valliyappan',
  github: 'varksh05',
  githubUrl: 'https://github.com/varksh05',
  avatarUrl: 'https://avatars.githubusercontent.com/u/38680847?v=4',
  website: 'https://varksh05.github.io',
};

const getImageUrl = createGetUrl(docsImageRoute);

export function getPageImageUrl(page: { slugs: string[]; locale?: string }) {
  const segments = [...page.slugs, 'image.png'];

  return { segments, url: getImageUrl(segments, page.locale) };
}
