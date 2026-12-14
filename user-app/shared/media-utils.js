export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function escapeJsAttr(value) {
  return String(value ?? '')
    .replace(/\\/g, '\\\\')
    .replace(/'/g, "\\'")
    .replace(/"/g, '&quot;')
    .replace(/\n/g, '\\n')
    .replace(/\r/g, '');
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
  if (fileId) {
    return `https://lh3.googleusercontent.com/d/${fileId}`;
  }
  return str;
}

export function handleSmartImageError(imgEl, originalUrl, fallbackUrl = '') {
  const fileId = extractDriveFileId(originalUrl);
  if (fileId && !imgEl.dataset.ucTried) {
    imgEl.dataset.ucTried = '1';
    imgEl.src = `https://drive.google.com/uc?export=view&id=${fileId}`;
    return;
  }
  if (fallbackUrl && !imgEl.dataset.fallbackTried) {
    imgEl.dataset.fallbackTried = '1';
    imgEl.src = fallbackUrl;
  }
}
