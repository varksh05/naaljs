import Script from 'next/script';

/**
 * Cloudflare Web Analytics: page views, referrers and countries, with no cookies (so no consent banner).
 * Only added when NEXT_PUBLIC_CF_BEACON_TOKEN is set at build time, so local and PR builds aren't counted.
 * The beacon follows client-side navigation between docs pages on its own.
 */
export function Analytics() {
  const token = process.env.NEXT_PUBLIC_CF_BEACON_TOKEN;
  if (!token) return null;
  return (
    <Script
      defer
      strategy="afterInteractive"
      src="https://static.cloudflareinsights.com/beacon.min.js"
      data-cf-beacon={JSON.stringify({ token, spa: true })}
    />
  );
}
