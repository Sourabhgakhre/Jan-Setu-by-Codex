import type { Metadata } from 'next';
import './globals.css';
import { Shell } from '@/components/Shell';
export const metadata: Metadata = { title: 'JanSetu — Connecting People, Enabling Ideas', description: 'Discover civic challenges, share ideas, and follow community progress with JanSetu.' };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) { return <html lang="en"><body><Shell>{children}</Shell></body></html>; }
