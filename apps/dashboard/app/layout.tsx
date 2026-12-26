import type { Metadata, Viewport } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';
import { DashboardShell } from '@/components/dashboard-shell';
import { THEME_INIT_SCRIPT } from '@/components/onyx/themeRules';
import { AuthProvider } from '@/lib/auth-context';
import { DataProvider } from '@/lib/data-context';
import './globals.css';

const geist = Geist({ subsets: ['latin'], variable: '--font-geist' });
const geistMono = Geist_Mono({ subsets: ['latin'], variable: '--font-geist-mono' });

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : 'http://localhost:3000',
  ),
  title: 'BP Tracker',
  openGraph: {
    title: 'BP Tracker: blood pressure tracking for elderly parents and their family',
    description:
      'An offline Android app for daily readings, and a dashboard for the family who look after them.',
    siteName: 'BP Tracker',
    type: 'website',
  },
  twitter: { card: 'summary_large_image' },
  description:
    'Native Kotlin Android app and caregiver dashboard for offline-first blood pressure tracking, WHO/ISH reference categories, and printable doctor reports.',
};

// Onyx web rule (convergence E5): width=1024 with no initialScale so desktop dashboards stay readable on phones.
export const viewport: Viewport = {
  width: 1024,
  initialScale: undefined,
  themeColor: '#000000',
  colorScheme: 'dark light',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      data-accent="teal"
      suppressHydrationWarning
      className={`${geist.variable} ${geistMono.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-full">
        <AuthProvider>
          <DataProvider>
            <DashboardShell>{children}</DashboardShell>
          </DataProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
