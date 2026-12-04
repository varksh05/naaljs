import { source } from '@/lib/source';
import { DocsLayout } from 'fumadocs-ui/layouts/docs';
import { ThemeSwitch } from 'fumadocs-ui/layouts/shared/slots/theme-switch';
import { baseOptions } from '@/lib/layout.shared';
import { GithubStars } from '@/components/github-stars';

export default function Layout({ children }: LayoutProps<'/docs'>) {
  const base = baseOptions();
  return (
    <DocsLayout
      tree={source.getPageTree()}
      {...base}
      // the GitHub link sits in the sidebar's bottom bar, next to the theme switch
      links={base.links?.filter((link) => link.type !== 'custom')}
      themeSwitch={{
        component: (
          <div className="flex min-w-0 flex-1 items-center">
            <GithubStars label="GitHub" className="min-w-0 flex-1 py-1 pe-1.5" />
            <ThemeSwitch className="px-1 py-0 border-y-0 border-e-0 rounded-none *:rounded-md" />
          </div>
        ),
      }}
    >
      {children}
    </DocsLayout>
  );
}
