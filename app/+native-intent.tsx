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

    const parsed = path.includes("://")
      ? Linking.parse(path)
      : Linking.parse("https://dummy.com" + ensureLeadingSlash(path));

    // expo-linking returns host for custom scheme like: novabox://share/<id>
    const scheme =
      typeof (parsed as any).scheme === "string" ? (parsed as any).scheme : "";

    const hostname =
      typeof (parsed as any).hostname === "string"
        ? (parsed as any).hostname
        : typeof (parsed as any).host === "string"
          ? (parsed as any).host
          : "";

    const qp = (parsed.queryParams ?? {}) as Record<string, unknown>;
    const qpId = typeof qp.id === "string" ? (qp.id as string) : undefined;
    const qpFileId =
      typeof qp.fileId === "string" ? (qp.fileId as string) : undefined;

    const rawPath = (parsed.path ?? "").replace(/^\/+/, ""); // remove leading "/"

    // ✅ Fix: handle novabox://share/<id> where "share" is HOSTNAME not PATH
    if (scheme === "novabox" && (hostname === "share" || hostname === "s")) {
      const id = qpId ?? qpFileId ?? rawPath;

      if (hostname === "share") {
        const out = id ? `/share/${id}` : "/share";
        console.log("[NativeIntent] scheme-host map ->", out);
        return out;
      }

      const out = id ? `/s/${id}` : "/s";
      console.log("[NativeIntent] scheme-host map ->", out);
      return out;
    }

    // Normal https links or already-path links
    const pathname = stripQueryAndHash(ensureLeadingSlash(parsed.path ?? ""));

    // https://nova1box.com/share?id=<uuid> -> /share/<uuid>
    const shareId = qpId ?? qpFileId;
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

    console.log("[NativeIntent] default ->", pathname || "/");
    return pathname || "/";
  } catch (e) {
    console.error("[NativeIntent] error:", e);
    return "/";
  }
}
