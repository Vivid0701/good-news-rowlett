// Turns a story's plain text into a list of blocks. Shared by the story pages and the RSS feed
// so both show the same headings, photos, videos and lists.
import covers from "./data/covers.json";
const inline = covers._inline || {};

function photo(text) {
  const t = text.trim();
  if (!/^photo:/i.test(t) && !/^\/?images\//i.test(t)) return null;
  const m = t.match(/^(?:photo:\s*)?(?:\/?images\/)?([^\s|\/]+\.(?:jpe?g|png|webp|gif|heic))\s*(?:\|\s*(.*))?$/i);
  if (!m) return null;
  const key = `/images/${m[1]}`;
  return { src: inline[key] || key, caption: (m[2] || "").trim() };
}
// A one-line paragraph that is short and has no ending punctuation (or starts with "## ") becomes a section heading.
function heading(text) {
  const t = text.trim();
  if (/^##\s+/.test(t)) return t.replace(/^##\s+/, "");
  if (t.includes("\n") || t.length > 60 || /^https?:/.test(t) || /^[-•]\s/.test(t)) return null;
  if (/[.!?:,;…]["”’)]*$/.test(t)) return null;
  return t;
}
function videoSrc(text) {
  if (!/^https?:\/\/\S+$/.test(text)) return null;
  let u;
  try { u = new URL(text); } catch { return null; }
  const host = u.hostname.replace(/^www\.|^m\./, "");
  if (host === "youtu.be") return `https://www.youtube-nocookie.com/embed/${u.pathname.slice(1)}`;
  if (host === "youtube.com") {
    const id = u.searchParams.get("v") || (u.pathname.match(/^\/(?:shorts|embed|live)\/([\w-]+)/) || [])[1];
    return id ? `https://www.youtube-nocookie.com/embed/${id}` : null;
  }
  if (host === "vimeo.com") {
    const id = (u.pathname.match(/^\/(\d+)/) || [])[1];
    return id ? `https://player.vimeo.com/video/${id}` : null;
  }
  if ((host === "facebook.com" || host === "fb.watch") && /video|watch|reel|fb\.watch/.test(text)) {
    return `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(text)}&show_text=false`;
  }
  return null;
}

export function storyBlocks(body = "") {
  const blocks = String(body).split(/\n{2,}/).map((b) => b.trim()).filter(Boolean);
  return blocks.map((b, i) => {
    const lines = b.split("\n");
    const video = videoSrc(b);
    const pic = photo(b);
    const head = !pic && !video && i < blocks.length - 1 ? heading(b) : null;
    if (head) return { type: "heading", text: head };
    if (pic) return { type: "photo", ...pic };
    if (video) return { type: "video", src: video, link: b };
    if (lines.every((l) => /^[-•]\s/.test(l))) return { type: "list", items: lines.map((l) => l.replace(/^[-•]\s/, "")) };
    return { type: "text", text: b };
  });
}
