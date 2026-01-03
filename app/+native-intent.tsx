export function redirectSystemPath({
  path,
  initial,
}: { path: string; initial: boolean }) {
  console.log('[Native Intent] Received path:', path);

  if (typeof path === 'string') {
    if (path.includes('/share') || path.includes('share')) {
      const shareRegex = /share\/?(?:\?id=)?([a-f0-9-]+)/i;
      const match = path.match(shareRegex);
      if (match && match[1]) {
        const fileId = match[1];
        console.log('[Native Intent] Extracted share fileId:', fileId);
        return `/share/${fileId}`;
      }

      const pathSegments = path.split('/');
      const shareIndex = pathSegments.findIndex(s => s === 'share');
      if (shareIndex !== -1 && pathSegments[shareIndex + 1]) {
        const fileId = pathSegments[shareIndex + 1].split('?')[0];
        console.log('[Native Intent] Extracted share fileId from segments:', fileId);
        return `/share/${fileId}`;
      }
    }
  }

  return path || '/';
}