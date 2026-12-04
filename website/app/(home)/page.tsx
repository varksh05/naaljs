import Link from 'next/link';
import { DynamicCodeBlock } from 'fumadocs-ui/components/dynamic-codeblock';
import { HugeiconsIcon } from '@hugeicons/react';
import { ArrowRight02Icon, CheckmarkBadge01Icon, FlashIcon, GithubIcon, NpmIcon, Package01Icon, PlayIcon } from '@hugeicons/core-free-icons';
import { Icon, type IconName } from '@/lib/icons';
import { author, npmUrl, repoUrl } from '@/lib/shared';
import { GithubStars } from '@/components/github-stars';

const heroCode = `import { neram } from 'neramjs'

const d = neram('2026-12-04T09:00:00Z')

d.tz('Asia/Kolkata').format('LLLL')
// → 'Friday, December 4, 2026 at 2:30 PM'

d.add(1, 'month').format('YYYY-MM-DD')
// → '2027-01-04'`;

const features = [
  {
    title: 'Real time zones',
    icon: 'TimeZone' as IconName,
    body: 'Every IANA zone, daylight saving handled the way Temporal does it, and conversions hundreds of times faster than Day.js.',
    href: '/docs/time-zones',
  },
  {
    title: 'Every language',
    icon: 'Translate' as IconName,
    body: 'Format, parse and show relative time in any locale the runtime knows. No locale files to import.',
    href: '/docs/locales',
  },
  {
    title: 'Recurring events',
    icon: 'Repeat' as IconName,
    body: 'RFC 5545 repeat rules, as in Google Calendar and Outlook, in any zone. Store the rule, expand it when you need dates.',
    href: '/docs/recurrence',
  },
  {
    title: 'Cron',
    icon: 'Clock' as IconName,
    body: 'Five- and six-field cron with L, W and #, evaluated in the zone you name so 9:00 stays 9:00.',
    href: '/docs/cron',
  },
  {
    title: 'Server and browser agree',
    icon: 'Server' as IconName,
    body: 'Week rules, math and recurrence are computed by neramjs itself, so what you store never depends on the runtime.',
    href: '/docs/backend-and-frontend',
  },
  {
    title: 'The Day.js API',
    icon: 'Migrate' as IconName,
    body: 'Same methods, plugins built in. Change one import and check a short list of differences.',
    href: '/docs/migrating-from-dayjs',
  },
];

const stats = [
  { icon: Package01Icon, value: '13 KB', label: 'gzipped, zero dependencies' },
  { icon: FlashIcon, value: '365×', label: 'faster time-zone conversion than Day.js' },
  { icon: CheckmarkBadge01Icon, value: '0', label: 'plugins or locale files to import' },
];

export default function HomePage() {
  return (
    <main className="flex flex-1 flex-col">
      <section className="mx-auto grid w-full max-w-6xl items-center gap-12 px-6 pt-16 pb-12 md:pt-24 lg:grid-cols-[1fr_1.1fr]">
        <div>
          <p className="mb-4 inline-flex items-center gap-2 rounded-full border bg-fd-card px-3 py-1 text-sm text-fd-muted-foreground">
            <span lang="ta">நேரம்</span>
            <span aria-hidden="true">·</span>
            <span>neram means &ldquo;time&rdquo; in Tamil</span>
          </p>
          <h1 className="text-4xl font-bold tracking-tight md:text-5xl">
            Dates, time zones and recurring events.{' '}
            <span className="text-fd-primary">One import.</span>
          </h1>
          <p className="mt-5 max-w-xl text-lg text-fd-muted-foreground">
            A date library for JavaScript and TypeScript with the Day.js API, real time zones, every language,
            and calendar repeat rules that give the same answer on the server and in the browser.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href="/docs"
              className="inline-flex items-center gap-2 rounded-lg bg-fd-primary px-5 py-2.5 font-medium text-fd-primary-foreground transition-opacity hover:opacity-90"
            >
              Get started
              <HugeiconsIcon icon={ArrowRight02Icon} size={18} />
            </Link>
            <Link
              href="/playground"
              className="inline-flex items-center gap-2 rounded-lg border bg-fd-card px-5 py-2.5 font-medium transition-colors hover:bg-fd-accent"
            >
              <HugeiconsIcon icon={PlayIcon} size={18} />
              Try it
            </Link>
            <a
              href={repoUrl}
              className="inline-flex items-center gap-2 rounded-lg border bg-fd-card px-5 py-2.5 font-medium transition-colors hover:bg-fd-accent"
            >
              <HugeiconsIcon icon={GithubIcon} size={18} />
              GitHub
            </a>
          </div>
          <div className="mt-6 flex max-w-md items-center gap-3">
            <div className="min-w-0 flex-1">
              <DynamicCodeBlock lang="bash" code="npm i neramjs" />
            </div>
            <a
              href={npmUrl}
              className="inline-flex shrink-0 items-center gap-1.5 text-sm font-medium text-fd-muted-foreground transition-colors hover:text-fd-foreground"
            >
              <HugeiconsIcon icon={NpmIcon} size={18} />
              View on npm
            </a>
          </div>
        </div>
        <div className="min-w-0">
          <DynamicCodeBlock lang="js" code={heroCode} />
          <Link
            href="/playground"
            className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-fd-primary hover:underline"
          >
            <HugeiconsIcon icon={PlayIcon} size={16} />
            Run this and more in the playground
          </Link>
        </div>
      </section>

      <section className="mx-auto w-full max-w-6xl px-6 pb-12">
        <div className="grid gap-4 rounded-2xl border bg-fd-card p-6 sm:grid-cols-3">
          {stats.map((s) => (
            <div key={s.label}>
              <div className="flex items-center gap-2 text-3xl font-bold text-fd-primary">
                <HugeiconsIcon icon={s.icon} size={28} />
                {s.value}
              </div>
              <div className="mt-1 text-sm text-fd-muted-foreground">{s.label}</div>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto w-full max-w-6xl px-6 pb-20">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((f) => (
            <Link
              key={f.title}
              href={f.href}
              className="rounded-2xl border bg-fd-card p-6 transition-colors hover:bg-fd-accent"
            >
              <span className="mb-4 inline-flex rounded-lg border bg-fd-background p-2 text-fd-primary">
                <Icon name={f.icon} />
              </span>
              <h2 className="font-semibold">{f.title}</h2>
              <p className="mt-2 text-sm text-fd-muted-foreground">{f.body}</p>
            </Link>
          ))}
        </div>
      </section>

      <footer className="flex flex-col items-center gap-3 border-t py-8 text-center text-sm text-fd-muted-foreground">
        <div className="flex flex-wrap items-center justify-center gap-2">
          <GithubStars />
          <a
            href={npmUrl}
            className="inline-flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-fd-muted-foreground transition-colors hover:bg-fd-accent hover:text-fd-accent-foreground"
          >
            <HugeiconsIcon icon={NpmIcon} size={16} />
            neramjs on npm
          </a>
        </div>
        <p className="flex items-center gap-1.5">
          MIT licensed · Made by
          <a
            href={author.githubUrl}
            className="inline-flex items-center gap-1.5 rounded-full py-0.5 pr-2 pl-0.5 font-medium text-fd-foreground transition-colors hover:bg-fd-accent"
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- static export, no image optimizer */}
            <img src={author.avatarUrl} alt="" width={24} height={24} className="size-6 rounded-full border" />
            {author.name}
          </a>
        </p>
      </footer>
    </main>
  );
}
