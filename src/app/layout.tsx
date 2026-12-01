import type { Metadata } from 'next';
import './globals.css';
export const metadata: Metadata = { title: 'Mini Drive — Dosyalarına yer aç', description: 'Dosyalarını yükle, klasörlerde düzenle ve her yerden eriş.' };
export default function RootLayout({ children }: { children: React.ReactNode }) { return <html lang="tr"><body>{children}</body></html>; }
