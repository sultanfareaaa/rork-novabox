import * as Linking from "expo-linking";

function stripQueryAndHash(input: string) {
  return input.split("#")[0].split("?")[0];
}

export function redirectSystemPath({
  path,
  initial,
}: {
  path: string;
  initial: boolean;
}) {
  try {
    console.log("[NativeIntent] incoming:", path, "initial:", initial);

    // Full URL case (https://... or novabox://...)
    if (path.includes("://")) {
      const parsed = Linking.parse(path);
      const rawPath = parsed.path ?? "";
      const pathname = rawPath.startsWith("/") ? rawPath : /${rawPath};
      const qp = parsed.queryParams ?? {};
      const shareId = typeof qp.id === "string" ? qp.id : undefined;

      // https://nova1box.com/share?id=<uuid>
      if (pathname === "/share" && shareId) {
        const out = /share/${shareId};
        console.log("[NativeIntent] map /share?id ->", out);
        return out;
      }

      // Preserve /share/<uuid> and /s/<code>
      const clean = stripQueryAndHash(pathname);
      if (clean.startsWith("/share/") || clean.startsWith("/s/")) {
        console.log("[NativeIntent] preserve ->", clean);
        return clean;
      }

      // Default: normalized pathname (NOT forced to "/")
      console.log("[NativeIntent] default ->", clean || "/");
      return clean || "/";
    }

    // Raw path case (may include ?id=)
    const [beforeQuery] = path.split("?");
    const pathname = beforeQuery.startsWith("/") ? beforeQuery : /${beforeQuery};
    const query = path.includes("?") ? path.split("?")[1] : "";
    const params = new URLSearchParams(query);
    const shareId = params.get("id") || undefined;

    if (pathname === "/share" && shareId) {
      const out = /share/${shareId};
      console.log("[NativeIntent] map raw /share?id ->", out);
      return out;
    }

    const clean = stripQueryAndHash(pathname);
    if (clean.startsWith("/share/") || clean.startsWith("/s/")) {
      console.log("[NativeIntent] preserve raw ->", clean);
      return clean;
    }

    console.log("[NativeIntent] raw default ->", clean || "/");
    return clean || "/";
  } catch (e) {
    console.error("[NativeIntent] error:", e);
    return "/";
  }
}
