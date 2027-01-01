import type { MetadataRoute } from 'next';
import { APP_URL } from '../lib/seo';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: '*', allow: '/', disallow: ['/api/', '/auth/', '/admin', '/nl/admin', '/preview', '/nl/preview'] }],
    sitemap: `${APP_URL}/sitemap.xml`,
    host: APP_URL,
  };
}
