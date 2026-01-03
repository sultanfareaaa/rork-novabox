export function redirectSystemPath({
  path,
  initial,
}: { path: string; initial: boolean }) {
  console.log('[Native Intent] Received path:', path, 'initial:', initial);

  if (!path || typeof path !== 'string') {
    console.log('[Native Intent] Invalid path, defaulting to home');
    return '/';
  }

  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  console.log('[Native Intent] Normalized path:', normalizedPath);

  try {
    const url = new URL(path.startsWith('http') ? path : `https://dummy.com${normalizedPath}`);
    const pathSegments = url.pathname.split('/').filter(Boolean);
    console.log('[Native Intent] Path segments:', pathSegments);

    // Handle /share or /share/ with query param ?id=<uuid>
    if (pathSegments[0] === 'share') {
      const fileId = url.searchParams.get('id');
      if (fileId) {
        console.log('[Native Intent] Routing share with query id:', fileId);
        return `/share/${fileId}`;
      }
      
      // Handle /share/<uuid> path-based routing
      if (pathSegments[1]) {
        console.log('[Native Intent] Routing share with path id:', pathSegments[1]);
        return `/share/${pathSegments[1]}`;
      }
    }

    // Handle /s/<shareCode> (public share links)
    if (pathSegments[0] === 's' && pathSegments[1]) {
      console.log('[Native Intent] Routing public share code:', pathSegments[1]);
      return `/s/${pathSegments[1]}`;
    }

    // For all other paths, preserve them (don't force redirect to home)
    console.log('[Native Intent] Preserving original path:', normalizedPath);
    return normalizedPath;
  } catch (error) {
    console.error('[Native Intent] Error parsing path:', error);
    // If parsing fails, preserve the original path instead of forcing home
    return normalizedPath;
  }
}