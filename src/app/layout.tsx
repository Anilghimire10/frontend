import type { Metadata } from 'next';
import type { Viewport } from 'next';
import type { ReactNode } from 'react';
import { DM_Sans, Manrope } from 'next/font/google';
import { PosProvider } from '@/providers/pos-provider';
import './globals.css';

const dmSans = DM_Sans({ subsets: ['latin'], display: 'swap', variable: '--font-sans' });
const manrope = Manrope({ subsets: ['latin'], display: 'swap', variable: '--font-display' });

export const metadata: Metadata = {
  title: 'Foodcode POS',
  description: 'Restaurant point of sale and store management',
  applicationName: 'Foodcode POS',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#f6f7f8',
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return <html lang="en" className={`${dmSans.variable} ${manrope.variable}`}><body><PosProvider>{children}</PosProvider></body></html>;
}
