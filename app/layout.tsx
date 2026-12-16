import type { Metadata } from 'next';
import './globals.css';
import { ZestaProvider } from '@/components/ZestaProvider';
import { SiteHeader } from '@/components/SiteHeader';
import { SiteFooter } from '@/components/SiteFooter';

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
