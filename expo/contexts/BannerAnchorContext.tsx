import createContextHook from '@nkzw/create-context-hook';
import { useState } from 'react';

export const [BannerAnchorProvider, useBannerAnchor] = createContextHook(() => {
  const [bannerTopInWindow, setBannerTopInWindow] = useState<number | null>(null);

  return {
    bannerTopInWindow,
    setBannerTopInWindow,
  };
});
