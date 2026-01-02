export function redirectSystemPath({
  path,
  initial,
}: { path: string; initial: boolean }) {
  console.log('[Native Intent] Incoming path:', path, 'initial:', initial);
  
  if (path.startsWith('/share/') || path.startsWith('share/')) {
    const cleanPath = path.startsWith('/') ? path : `/${path}`;
    console.log('[Native Intent] Share link detected, keeping path:', cleanPath);
    return cleanPath;
  }
  
  console.log('[Native Intent] Default redirect to /');
  return '/';
}