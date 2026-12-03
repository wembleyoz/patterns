import { Geist } from 'next/font/google';
import type { Metadata } from 'next';
import { Provider } from '@/components/provider';
import { cn } from '@/lib/utils';
import './global.css';

const geist = Geist({ subsets: ['latin', 'latin-ext'], variable: '--font-sans' });

// Absolute base for Open Graph images. Set SITE_URL when deploying elsewhere than Vercel.
const siteUrl =
  process.env.SITE_URL ??
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : 'http://localhost:3000');

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: '@wembleyoz/patterns: wzorce projektowe w TypeScripcie',
    template: '%s | @wembleyoz/patterns',
  },
  description:
    'Reużywalne, w pełni typowane klocki dla 23 klasycznych wzorców projektowych w TypeScripcie, z dokumentacją po polsku.',
};

export default function Layout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="pl" className={cn('font-sans', geist.variable)} suppressHydrationWarning>
      <body className="flex flex-col min-h-screen">
        <Provider>{children}</Provider>
      </body>
    </html>
  );
}
