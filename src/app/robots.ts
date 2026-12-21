import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: ['/api/', '/dashboard', '/pos/', '/kds', '/payroll', '/access-matrix', '/branches', '/settings', '/staff', '/sales', '/finance', '/reports', '/inventory', '/commissions'],
      },
    ],
    sitemap: 'https://urbanautoexpress.com/sitemap.xml',
    host: 'https://urbanautoexpress.com',
  };
}
