import type { Metadata } from 'next';
import { Fraunces, IBM_Plex_Sans_Arabic, JetBrains_Mono, Manrope } from 'next/font/google';
import './globals.css';
import { ZestaProvider } from '@/components/ZestaProvider';
import { SiteHeader } from '@/components/SiteHeader';
import { SiteFooter } from '@/components/SiteFooter';

const manrope = Manrope({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-sans',
});

const fraunces = Fraunces({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  variable: '--font-display',
});

const ibmPlexArabic = IBM_Plex_Sans_Arabic({
  subsets: ['arabic'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-arabic',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-mono',
});

export const metadata: Metadata = {
  title: 'ZESTA — Your Kitchen. Your Chef. Your Way.',
  description:
    'Tell ZESTA what you have. ZESTA tells you what you can cook. Smart Fridge inventory, honest recipe matching, AI Personal Chef, step-by-step cooking timers, meal planner, and bilingual Arabic/English support.',
  openGraph: {
    title: 'ZESTA — Your Kitchen. Your Chef. Your Way.',
    description:
      'Intelligent personal cooking platform with Smart Fridge scanner, ingredient-based recipe matching, step-by-step cooking mode, and AI Personal Chef.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'ZESTA — Your Kitchen. Your Chef. Your Way.',
    description:
      'Tell ZESTA what you have. ZESTA tells you what you can cook. Bilingual English & Arabic cooking companion.',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      dir="ltr"
      data-scroll-behavior="smooth"
      className={`${manrope.variable} ${fraunces.variable} ${ibmPlexArabic.variable} ${jetbrainsMono.variable}`}
      suppressHydrationWarning
    >
      <body className="min-h-screen flex flex-col bg-[#FAF8F3] text-[#262722] dark:bg-[#161714] dark:text-[#F4F1EA]" suppressHydrationWarning>
        <ZestaProvider>
          <SiteHeader />
          <main className="flex-1">{children}</main>
          <SiteFooter />
        </ZestaProvider>
      </body>
    </html>
  );
}
