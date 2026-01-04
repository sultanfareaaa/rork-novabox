export function redirectSystemPath({
  path,
  initial,
}: { path: string; initial: boolean }) {
  console.log('[Native Intent] Original path:', path, 'initial:', initial);
  
  // Normalize to start with /
  let normalizedPath = path.startsWith('/') ? path : `/${path}`;
  
  // Extract path without query string for processing
  const [pathWithoutQuery, queryString] = normalizedPath.split('?');
  
  // Handle /share routes with query param: /share?id=<uuid> → /share/<uuid>
  if (pathWithoutQuery === '/share' && queryString) {
    const params = new URLSearchParams(queryString);
    const id = params.get('id');
    if (id) {
      console.log('[Native Intent] Mapped /share?id= to:', `/share/${id}`);
      return `/share/${id}`;
    }
  }
  
  // Handle /share/<uuid> (already correct format)
  if (pathWithoutQuery.startsWith('/share/')) {
    const uuid = pathWithoutQuery.split('/')[2];
    if (uuid) {
      console.log('[Native Intent] Preserving /share/<uuid>:', `/share/${uuid}`);
      return `/share/${uuid}`;
    }
  }
  
  // Handle /s/<code> (public share codes)
  if (pathWithoutQuery.startsWith('/s/')) {
    const code = pathWithoutQuery.split('/')[2];
    if (code) {
      console.log('[Native Intent] Preserving /s/<code>:', `/s/${code}`);
      return `/s/${code}`;
    }
  }
  
  // Default: return normalized path without query string
  console.log('[Native Intent] Default behavior, returning:', pathWithoutQuery);
  return pathWithoutQuery;
}
