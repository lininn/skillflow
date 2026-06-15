export function shortPath(value) {
  if (!value) return '';
  const parts = value.split('/');
  return parts.length > 4 ? `.../${parts.slice(-3).join('/')}` : value;
}

export function getPickedFolderName(file) {
  const relativePath = file?.webkitRelativePath || file?.name || '';
  const parts = relativePath.split('/').filter(Boolean);
  return parts[0] || '已选择文件夹';
}

export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function cssEscape(value) {
  if (window.CSS?.escape) return CSS.escape(value);
  return String(value).replace(/"/g, '\\"');
}

export function parseFrontmatter(content) {
  if (!content.startsWith('---\n')) return {};
  const end = content.indexOf('\n---', 4);
  if (end < 0) return {};
  return content.slice(4, end).split('\n').reduce((data, line) => {
    const idx = line.indexOf(':');
    if (idx < 0) return data;
    const key = line.slice(0, idx).trim();
    const value = line.slice(idx + 1).trim().replace(/^["']|["']$/g, '');
    if (key) data[key] = value;
    return data;
  }, {});
}

export function toDisplayName(name) {
  return name
    .split(/[-_\s]+/)
    .filter(Boolean)
    .map((part) => `${part[0]?.toUpperCase() || ''}${part.slice(1)}`)
    .join(' ');
}

export function groupBy(items, getKey) {
  return items.reduce((groups, item) => {
    const key = getKey(item);
    groups[key] = groups[key] || [];
    groups[key].push(item);
    return groups;
  }, {});
}
