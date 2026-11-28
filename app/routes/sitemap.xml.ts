// app/routes/sitemap.xml.ts
// Resource route — serves /sitemap.xml (referenced from public/robots.txt).
// Built at request time from static routes + published MDX content,
// so new work/writing entries appear automatically.

import { getAllArticles, getAllProjects } from "~/lib/mdx.server";
import { SITE_URL } from "~/lib/constants";

type SitemapEntry = {
  path: string;
  lastmod?: string;
};

// /privacy is intentionally excluded — it is marked noindex.
const STATIC_PATHS = ["/", "/about", "/work", "/writing", "/contact"];

const CACHE_CONTROL = "public, max-age=3600, s-maxage=86400";

// Frontmatter dates may be quoted strings or YAML-parsed Date objects
function toW3CDate(value: unknown): string | undefined {
  if (!value) return undefined;
  const date = new Date(value as string | Date);
  if (Number.isNaN(date.getTime())) return undefined;
  return date.toISOString().slice(0, 10);
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function renderEntry({ path, lastmod }: SitemapEntry): string {
  const loc = `  <url>\n    <loc>${escapeXml(`${SITE_URL}${path}`)}</loc>`;
  const mod = lastmod ? `\n    <lastmod>${lastmod}</lastmod>` : "";
  return `${loc}${mod}\n  </url>`;
}

export async function loader() {
  const isDev = process.env.NODE_ENV === "development";
  const [articles, projects] = await Promise.all([
    getAllArticles(),
    getAllProjects(),
  ]);

  // getAllArticles keeps drafts in dev — the sitemap never should
  const publishedArticles = isDev
    ? articles.filter((a) => a.status !== "draft")
    : articles;

  const latestArticle = toW3CDate(publishedArticles[0]?.date);

  const entries: SitemapEntry[] = [
    ...STATIC_PATHS.map((path) => ({
      path: path === "/" ? "" : path,
      lastmod: path === "/writing" ? latestArticle : undefined,
    })),
    ...projects.map((p) => ({ path: `/work/${p.slug}` })),
    ...publishedArticles.map((a) => ({
      path: `/writing/${a.slug}`,
      lastmod: toW3CDate(a.date),
    })),
  ];

  const xml = [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">`,
    ...entries.map(renderEntry),
    `</urlset>`,
  ].join("\n");

  return new Response(xml, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": CACHE_CONTROL,
    },
  });
}
