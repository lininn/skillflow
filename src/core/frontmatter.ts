export interface FrontmatterResult {
  data: Record<string, string>;
  body: string;
}

export function parseFrontmatter(content: string): FrontmatterResult {
  if (!content.startsWith('---\n')) return { data: {}, body: content };

  const end = content.indexOf('\n---', 4);
  if (end < 0) return { data: {}, body: content };

  const raw = content.slice(4, end).trim();
  const data: Record<string, string> = {};

  for (const line of raw.split('\n')) {
    const idx = line.indexOf(':');
    if (idx < 0) continue;
    const key = line.slice(0, idx).trim();
    const value = line.slice(idx + 1).trim().replace(/^["']|["']$/g, '');
    if (key) data[key] = value;
  }

  return { data, body: content.slice(end + 4) };
}
