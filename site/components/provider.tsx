'use client';
import SearchDialog from '@/components/search';
import { RootProvider } from 'fumadocs-ui/provider/next';
import { translationsPl } from '@/lib/translations-pl';
import { type ReactNode } from 'react';

export function Provider({ children }: { children: ReactNode }) {
  return <RootProvider search={{ SearchDialog }} i18n={{ locale: 'pl', translations: translationsPl }}>{children}</RootProvider>;
}
