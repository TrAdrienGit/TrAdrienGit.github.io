import type { APIRoute } from 'astro';
import { projectPath, ROUTES } from '@/bll/i18n';
import { LANGS } from '@/bo/project';
import { listProjects } from '@/dal/content';

/** Every page in both languages, each one naming its translation. */
export const GET: APIRoute = async ({ site }) => {
  const projects = await listProjects();
  const pages = [ROUTES.home, ROUTES.projects, ROUTES.resume, ...projects.map((p) => ({ fr: projectPath(p.slug, 'fr'), en: projectPath(p.slug, 'en') }))];
  const url = (path: string) => new URL(path, site).href;
  const entries = pages.flatMap((page) =>
    LANGS.map((lang) => {
      const links = LANGS.map((l) => `<xhtml:link rel="alternate" hreflang="${l}" href="${url(page[l])}"/>`).join('');
      return `<url><loc>${url(page[lang])}</loc>${links}</url>`;
    }),
  );
  const body = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${entries.join('\n')}\n</urlset>\n`;
  return new Response(body, { headers: { 'Content-Type': 'application/xml' } });
};
