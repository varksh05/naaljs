import { Analytics as VercelAnalytics } from '@vercel/analytics/next';

/**
 * Vercel Web Analytics: page views, referrers and countries, with no cookies (so no consent banner).
 * The script is served by Vercel itself, so it only counts on Vercel deployments; elsewhere
 * (local dev, the CI check build) it does nothing.
 */
export function Analytics() {
  return <VercelAnalytics />;
}
