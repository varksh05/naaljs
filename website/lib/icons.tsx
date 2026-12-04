import { HugeiconsIcon } from '@hugeicons/react';
import {
  Alert02Icon,
  ApiIcon,
  ArrowDataTransferHorizontalIcon,
  BookOpen01Icon,
  Briefcase01Icon,
  Bug01Icon,
  Calendar03Icon,
  CalendarCheckIcon,
  CalculatorIcon,
  Clock01Icon,
  DashboardSpeed01Icon,
  Database01Icon,
  Download01Icon,
  Exchange01Icon,
  HourglassIcon,
  RepeatIcon,
  ServerStack01Icon,
  SourceCodeIcon,
  TextFontIcon,
  TimeZoneIcon,
  Timer01Icon,
  TranslateIcon,
} from '@hugeicons/core-free-icons';
import type { LoaderPlugin } from 'fumadocs-core/source';

/** Icons that pages and MDX can refer to by name (`icon: TimeZone` in frontmatter, `<Icon name="TimeZone" />`). */
export const icons = {
  Alert: Alert02Icon,
  Api: ApiIcon,
  Book: BookOpen01Icon,
  Briefcase: Briefcase01Icon,
  Bug: Bug01Icon,
  Calculator: CalculatorIcon,
  Calendar: Calendar03Icon,
  CalendarCheck: CalendarCheckIcon,
  Clock: Clock01Icon,
  Code: SourceCodeIcon,
  Database: Database01Icon,
  Download: Download01Icon,
  Exchange: Exchange01Icon,
  Hourglass: HourglassIcon,
  Migrate: ArrowDataTransferHorizontalIcon,
  Repeat: RepeatIcon,
  Server: ServerStack01Icon,
  Speed: DashboardSpeed01Icon,
  Text: TextFontIcon,
  Timer: Timer01Icon,
  TimeZone: TimeZoneIcon,
  Translate: TranslateIcon,
};

export type IconName = keyof typeof icons;

export function Icon({ name, className }: { name: IconName; className?: string }) {
  const icon = icons[name];
  if (!icon) throw new Error(`Unknown icon "${name}". Add it to lib/icons.tsx.`);
  return <HugeiconsIcon icon={icon} className={className} />;
}

/** Turns the `icon` frontmatter of pages and folders into Hugeicons in the sidebar. */
export function hugeiconsPlugin(): LoaderPlugin {
  const replace = <T extends { icon?: unknown }>(node: T): T => {
    if (typeof node.icon === 'string') {
      if (!(node.icon in icons)) throw new Error(`Unknown icon "${node.icon}" in frontmatter. Add it to lib/icons.tsx.`);
      node.icon = <Icon name={node.icon as IconName} />;
    }
    return node;
  };
  return {
    name: 'neram:hugeicons',
    transformPageTree: { file: replace, folder: replace, separator: replace },
  };
}
