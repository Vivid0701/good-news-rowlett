import { statSync } from "node:fs";
import { join } from "node:path";
import { goodNews, SITE_NAME } from "../lib.js";
import { storyBlocks } from "../story-blocks.js";

// RSS 2.0 feed of published stories, newest first, with a photo, a summary and the full text.
const esc = (s) => String(s ?? "").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "")
  .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const mime = (p) => ({ png: "image/png", webp: "image/webp", gif: "image/gif" })[p.split(".").pop().toLowerCase()] || "image/jpeg";

export function GET({ site }) {
  const abs = (p) => new URL(p, site).href;
  const image = (src, caption) => `<figure><img src="${esc(abs(src))}" alt="${esc(caption)}">${caption ? `<figcaption>${esc(caption)}</figcaption>` : ""}</figure>`;
  const block = (b) => {
    if (b.type === "heading") return `<h2>${esc(b.text)}</h2>`;
    if (b.type === "photo") return image(b.src, b.caption);
    if (b.type === "video") return `<p><a href="${esc(b.link)}">Watch the video</a></p>`;
    if (b.type === "list") return `<ul>${b.items.map((l) => `<li>${esc(l)}</li>`).join("")}</ul>`;
    return `<p>${esc(b.text)}</p>`;
  };
  const fullText = (g) => [
    image(g.photo, g.credit || ""),
    ...storyBlocks(g.body).map(block),
    g.sources?.length ? `<p>Source${g.sources.length > 1 ? "s" : ""}: ${g.sources.map((s) => `<a href="${esc(s.url)}">${esc(s.name)}</a>`).join(" · ")}</p>` : "",
  ].filter(Boolean).join("\n");

  const stories = [...goodNews].sort((a, b) => b.createdAt - a.createdAt);
  const items = stories.map((g) => {
    const url = esc(abs(`/${g.id}`)), cover = esc(abs(g.cover)), type = mime(g.cover);
    return `    <item>
      <title>${esc(g.title)}</title>
      <link>${url}</link>
      <guid isPermaLink="true">${url}</guid>
      ${g.createdAt ? `<pubDate>${new Date(g.createdAt).toUTCString()}</pubDate>` : ""}
      <dc:creator>${esc(g.author || SITE_NAME)}</dc:creator>
      <description>${esc(g.excerpt)}</description>
      <enclosure url="${cover}" length="${statSync(join(process.cwd(), "public", g.cover)).size}" type="${type}"/>
      <media:content url="${cover}" medium="image" type="${type}" width="1200" height="630"/>
      <media:thumbnail url="${cover}" width="1200" height="630"/>
      <content:encoded>${esc(fullText(g))}</content:encoded>
    </item>`;
  }).join("\n");

  return new Response(`<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:content="http://purl.org/rss/1.0/modules/content/" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:media="http://search.yahoo.com/mrss/">
  <channel>
    <title>${SITE_NAME}</title>
    <link>${abs("/")}</link>
    <atom:link href="${abs("/rss.xml")}" rel="self" type="application/rss+xml"/>
    <description>Short, true stories about the good people of Rowlett, Texas.</description>
    <language>en-us</language>
    <lastBuildDate>${new Date(stories[0]?.createdAt || 0).toUTCString()}</lastBuildDate>
    <image><url>${abs("/good-news-icon.png")}</url><title>${SITE_NAME}</title><link>${abs("/")}</link></image>
${items}
  </channel>
</rss>
`, { headers: { "Content-Type": "application/rss+xml" } });
}
