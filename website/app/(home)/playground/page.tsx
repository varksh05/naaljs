import type { Metadata } from 'next';
import { Playground } from '@/components/playground';

export const metadata: Metadata = {
  title: 'Playground',
  description: 'Write and run neramjs code in your browser: time zones, languages, recurring events and cron.',
};

export default function PlaygroundPage() {
  return (
    <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col px-4 py-8 md:px-6">
      <h1 className="text-2xl font-bold">Playground</h1>
      <p className="mt-1 mb-6 text-fd-muted-foreground">
        Edit the code and press Run. Pick an example to start from, or share a link to your code.
      </p>
      <Playground />
    </main>
  );
}
