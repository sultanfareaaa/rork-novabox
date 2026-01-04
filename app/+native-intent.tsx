// app/+native-intent.tsx

type RedirectArgs = { path: string; initial: boolean };

function normalizeToPathOnly(raw: string): { pathname: string; search: string } {
  if (!raw) return { pathname: "/", search: "" };

  try {
    // If we got a full URL (https://... or novabox://...), parse it as-is
    if (raw.includes("://")) {
      const u = new URL(raw);
      return { pathname: u.pathname || "/", search: u.search || "" };
    }

    // Otherwise treat it like a path+query (e.g. "/share?id=..." or "share?id=...")
    const p = raw.startsWith("/") ? raw : `/${raw}`;
    const u = new URL(`https://dummy.local${p}`);
    return { pathname: u.pathname || "/", search: u.search || "" };
  } catch {
    // Fallback: strip query manually
    const onlyPath = raw.split("?")[0] || "/";
    return { pathname: onlyPath.startsWith("/") ? onlyPath : `/${onlyPath}`, search: "" };
  }
}

export function redirectSystemPath({ path, initial }: RedirectArgs) {
  const { pathname, search } = normalizeToPathOnly(path);
  const params = new URLSearchParams(search);

  // ✅ Map: /share?id=<uuid>  -> /share/<uuid>
  if (pathname === "/share") {
    const id = params.get("id");
    if (id) {
      if (__DEV__) console.log("[NativeIntent] /share?id ->", `/share/${id}`);
      return `/share/${id}`;
    }
    if (__DEV__) console.log("[NativeIntent] /share (no id) -> /share");
    return "/share";
  }

  // ✅ Keep: /share/<uuid>
  if (pathname.startsWith("/share/")) {
    if (__DEV__) console.log("[NativeIntent] keep ->", pathname);
    return pathname;
  }

  // ✅ Keep: /s/<code>
  if (pathname.startsWith("/s/")) {
    if (__DEV__) console.log("[NativeIntent] keep ->", pathname);
    return pathname;
  }

  // ✅ Default: return normalized path ONLY (no query)
  const out = pathname.startsWith("/") ? pathname : `/${pathname}`;
  if (__DEV__) console.log("[NativeIntent] default ->", out, { initial });
  return out;
}
