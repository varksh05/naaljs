import type { BaseLayoutProps } from 'fumadocs-ui/layouts/shared';
import { HugeiconsIcon } from '@hugeicons/react';
import { BookOpen01Icon, PlayCircleIcon } from '@hugeicons/core-free-icons';
import { LogoMark } from '@/components/logo-mark';
import { GithubStars } from '@/components/github-stars';
import { appName } from './shared';

export function Logo() {
  return (
    <span className="flex items-center gap-2 font-semibold">
      <LogoMark size={26} />
      {appName}
    </span>
  );
}

export function baseOptions(): BaseLayoutProps {
  return {
    nav: {
      title: <Logo />,
    },
    links: [
      { text: 'Docs', url: '/docs', active: 'nested-url', icon: <HugeiconsIcon icon={BookOpen01Icon} /> },
      { text: 'Playground', url: '/playground', icon: <HugeiconsIcon icon={PlayCircleIcon} /> },
      // GitHub link with the star count in the home navbar; the docs layout moves it next to the theme switch
      { type: 'custom', secondary: true, children: <GithubStars /> },
    ],
  };
}
