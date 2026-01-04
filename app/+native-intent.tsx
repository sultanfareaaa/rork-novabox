import * as Linking from "expo-linking";

type RedirectArgs = { path: string; initial: boolean };

function stripQueryAndHash(input: string) {
  return input.split("#")[0].split("?")[0];
}

function ensureLeadingSlash(p: string) {
  if (!p) return "/";
  return p.startsWith("/") ? p : "/" + p;
}

export function redirectSystemPath({ path, initial }: RedirectArgs) {
  try {
    console.log("[NativeIntent] incoming:", path, "initial:", initial);

    if (!path) return "/";

    // Parse either full URL or a raw path by attaching a dummy host
    const parsed = path.includes("://")
      ? Linking.parse(path)
      : Linking.parse("https://dummy.com" + ensureLeadingSlash(path));

    const rawPath = parsed.path ?? "";
    let pathname = ensureLeadingSlash(rawPath);
    pathname = stripQueryAndHash(pathname);

    const qp = parsed.queryParams ?? {};
    const shareId = typeof qp.id === "string" ? qp.id : undefined;

    // https://nova1box.com/share?id=<uuid>  ->  /share/<uuid>
    if (pathname === "/share" && shareId) {
      const out = "/share/" + shareId;
      console.log("[NativeIntent] map /share?id ->", out);
      return out;
    }

    // Preserve /share/<uuid> and /s/<code>
    if (pathname.startsWith("/share/") || pathname.startsWith("/s/")) {
      console.log("[NativeIntent] preserve ->", pathname);
      return pathname;
    }

    // Default: normalize (do NOT force to "/")
    console.log("[NativeIntent] default ->", pathname || "/");
    return pathname || "/";
  } catch (e) {
    console.error("[NativeIntent] error:", e);
    return "/";
  }
}
