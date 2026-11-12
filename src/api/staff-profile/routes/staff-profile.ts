import { factories } from '@strapi/strapi';

// Not exposed on the public content API; the CMS dashboard reads these via /api/cms.
export default factories.createCoreRouter('api::staff-profile.staff-profile', { only: [] });
