import * as Linking from 'expo-linking';

type RedirectArgs = { path: string; initial: boolean };

export function redirectSystemPath({ path, initial }: RedirectArgs) {
  console.log('[NativeIntent] Received path:', path, 'initial:', initial);

  if (!path || path === '/') {
    console.log('[NativeIntent] Empty or root path, returning /');
    return '/';
  }

  try {
    let parsedUrl: Linking.ParsedURL;
    
    if (path.includes('://')) {
      parsedUrl = Linking.parse(path);
    } else {
      const normalizedPath = path.startsWith('/') ? path : `/${path}`;
      parsedUrl = Linking.parse(`https://dummy.com${normalizedPath}`);
    }

    const pathname = parsedUrl.path || '';
    const queryParams = parsedUrl.queryParams || {};
    
    console.log('[NativeIntent] Parsed - pathname:', pathname, 'query:', queryParams);

    if (pathname === 'share' || pathname === '/share') {
      const shareId = queryParams.id as string | undefined;
      if (shareId) {
        const result = `/share/${shareId}`;
        console.log('[NativeIntent] Mapped /share?id= to:', result);
        return result;
      }
      console.log('[NativeIntent] /share without id, returning /share');
      return '/share';
    }

    if (pathname.startsWith('share/') || pathname.startsWith('/share/')) {
      const result = pathname.startsWith('/') ? pathname : `/${pathname}`;
      console.log('[NativeIntent] Keep share route:', result);
      return result;
    }

    if (pathname.startsWith('s/') || pathname.startsWith('/s/')) {
      const result = pathname.startsWith('/') ? pathname : `/${pathname}`;
      console.log('[NativeIntent] Keep s route:', result);
      return result;
    }

    const result = pathname.startsWith('/') ? pathname : `/${pathname}`;
    console.log('[NativeIntent] Default normalized path:', result);
    return result;
    
  } catch (error) {
    console.error('[NativeIntent] Parse error:', error);
    const fallback = path.startsWith('/') ? path.split('?')[0] : `/${path.split('?')[0]}`;
    console.log('[NativeIntent] Fallback path:', fallback);
    return fallback;
  }
}
