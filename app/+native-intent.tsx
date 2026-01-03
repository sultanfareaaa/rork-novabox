export function redirectSystemPath({
  path,
  initial,
}: { path: string; initial: boolean }) {
  console.log('[Native Intent] Received path:', path);

  if (typeof path === 'string' && path) {
    if (path.includes('share')) {
      let fileId: string | null = null;

      // Try to extract from query param: ?id=<UUID> or &id=<UUID>
      const queryMatch = path.match(/[?&]id=([a-f0-9-]+)/i);
      if (queryMatch && queryMatch[1]) {
        fileId = queryMatch[1];
        console.log('[Native Intent] Extracted fileId from query param:', fileId);
      }

      // Try to extract from path: share/<UUID> or /share/<UUID>
      if (!fileId) {
        const pathMatch = path.match(/\/share\/([a-f0-9-]+)/i);
        if (pathMatch && pathMatch[1]) {
          fileId = pathMatch[1];
          console.log('[Native Intent] Extracted fileId from path:', fileId);
        }
      }

      // Try path segments as fallback
      if (!fileId) {
        const pathSegments = path.split('/');
        const shareIndex = pathSegments.findIndex(s => s === 'share');
        if (shareIndex !== -1 && pathSegments[shareIndex + 1]) {
          const segment = pathSegments[shareIndex + 1].split('?')[0].split('&')[0];
          if (/^[a-f0-9-]+$/i.test(segment)) {
            fileId = segment;
            console.log('[Native Intent] Extracted fileId from segments:', fileId);
          }
        }
      }

      if (fileId) {
        return `/share/${fileId}`;
      }
    }
  }

  return path || '/';
}