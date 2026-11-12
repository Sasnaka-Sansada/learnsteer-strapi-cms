import type { Core } from '@strapi/strapi';

const config = ({ env }: Core.Config.Shared.ConfigParams): Core.Config.Middlewares => {
  const r2 = env('R2_PUBLIC_URL');
  const mediaSrc = ["'self'", 'data:', 'blob:', 'https://cdn.learnsteer.lk', ...(r2 ? [r2] : [])];
  // Origins of the LearnSteer dashboard (the Next.js UI in dashboard/)
  const dashboardOrigins = (env('CMS_DASHBOARD_ORIGINS', 'http://localhost:3000') as string)
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  return [
    'strapi::logger',
    'strapi::errors',
    {
      name: 'strapi::security',
      config: {
        contentSecurityPolicy: {
          useDefaults: true,
          directives: {
            'connect-src': ["'self'", 'https:'],
            'img-src': mediaSrc,
            'media-src': mediaSrc,
            upgradeInsecureRequests: null,
          },
        },
      },
    },
    { name: 'strapi::cors', config: { origin: dashboardOrigins } },
    'strapi::poweredBy',
    'strapi::query',
    { name: 'strapi::body', config: { formidable: { maxFileSize: 60 * 1024 * 1024 } } },
    'strapi::session',
    'strapi::favicon',
    'strapi::public',
  ];
};

export default config;
