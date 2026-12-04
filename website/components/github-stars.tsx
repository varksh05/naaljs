import { fetchRepositoryInfo } from 'fumadocs-ui/components/github-info';
import { gitConfig, repoUrl } from '@/lib/shared';
import { cn } from '@/lib/cn';

/**
 * The repository link with its star count, read from the GitHub API when the site is built.
 * If GitHub can't be reached (rate limits, offline builds) it is still a plain GitHub link.
 */
export async function GithubStars({ className, label }: { className?: string; label?: string }) {
  let stars: number | undefined;
  try {
    ({ stars } = await fetchRepositoryInfo({
      owner: gitConfig.user,
      repo: gitConfig.repo,
      token: process.env.GITHUB_TOKEN,
      fetchOptions: { cache: 'force-cache' },
    }));
  } catch {
    stars = undefined;
  }
  return (
    <a
      href={repoUrl}
      target="_blank"
      rel="noreferrer noopener"
      aria-label={stars === undefined ? 'neramjs on GitHub' : `neramjs on GitHub, ${stars} ${stars === 1 ? 'star' : 'stars'}`}
      className={cn(
        'inline-flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-fd-muted-foreground transition-colors hover:bg-fd-accent hover:text-fd-accent-foreground',
        className,
      )}
    >
      <svg viewBox="0 0 24 24" fill="currentColor" className="size-4 shrink-0" aria-hidden="true">
        <path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" />
      </svg>
      <span className="truncate">{label ?? `${gitConfig.user}/${gitConfig.repo}`}</span>
      {stars !== undefined && (
        <span className="ml-auto inline-flex items-center gap-1 rounded-md border bg-fd-card px-1.5 py-0.5 text-xs font-medium text-fd-foreground">
          <svg viewBox="0 0 24 24" fill="currentColor" className="size-3 text-amber-500" aria-hidden="true">
            <path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z" />
          </svg>
          {new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 }).format(stars)}
        </span>
      )}
    </a>
  );
}
