export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function extractDriveFileId(url) {
  const str = String(url || '').trim();
  if (!str || str.startsWith('data:image/')) return '';
  const fileMatch = str.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
  if (fileMatch && fileMatch[1]) return fileMatch[1];
  const idParamMatch = str.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (idParamMatch && idParamMatch[1]) return idParamMatch[1];
  const lh3Match = str.match(/lh3\.googleusercontent\.com\/d\/([a-zA-Z0-9_-]+)/);
  if (lh3Match && lh3Match[1]) return lh3Match[1];
  return '';
}

export function normalizeMediaUrl(url, fallbackUrl = '') {
  const str = String(url || '').trim();
  if (!str) return fallbackUrl;
  const fileId = extractDriveFileId(str);
  return fileId ? `https://lh3.googleusercontent.com/d/${fileId}` : str;
}
