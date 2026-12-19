import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Urban Auto Express',
    short_name: 'Urban Auto Express',
    description: 'Premium Lounge, Auto Accessories & Car Detailing in Nakuru, Kenya.',
    start_url: '/',
    display: 'standalone',
    background_color: '#FFFFFF',
    theme_color: '#FF6A00',
    icons: [
      { src: '/assets/landing/logo.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/assets/landing/logo.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
