import type { Metadata } from 'next';
import './globals.css';
import 'leaflet/dist/leaflet.css';
import { CartProvider } from '@/context/CartContext';

export const metadata: Metadata = {
  title: 'Mankerz Eats | SaaS Gastronómico Multi-Tenant',
  description: 'Plataforma integral para hamburgueserías, cafeterías y restaurantes con menú digital, KDS de cocina y delivery optimizado con IA.',
  icons: {
    icon: '/favicon.ico',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" className="dark">
      <body className="bg-background text-zinc-100 antialiased min-h-screen flex flex-col selection:bg-accent selection:text-black">
        <CartProvider>{children}</CartProvider>
      </body>
    </html>
  );
}
