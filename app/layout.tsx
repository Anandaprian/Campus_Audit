import type { Metadata } from 'next';
import './globals.css';
import { WorkspaceProvider } from '@/components/WorkspaceProvider';
import { AppShell } from '@/components/AppShell';

export const metadata: Metadata = {
  title: 'CampusAudit OS — Real Campus Energy, Water & Waste Audit',
  description:
    'Simple campus energy, water, and waste audit software for Indian colleges. Build real buildings, floors, rooms, and appliances with usage frequency templates, scan bills, upload Excel sheets, and generate NAAC Criterion 7 reports.',
  alternates: { canonical: 'https://campusaudit.local/' },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: 'CampusAudit OS',
    applicationCategory: 'BusinessApplication',
    operatingSystem: 'Web',
    description:
      'Campus energy, water, and waste audit platform for Indian colleges with room-by-room appliance modeling, bill scanning, Excel upload, and NAAC Criterion 7 reporting.',
  };

  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Public+Sans:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="antialiased">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
        <WorkspaceProvider>
          <AppShell>{children}</AppShell>
        </WorkspaceProvider>
      </body>
    </html>
  );
}
