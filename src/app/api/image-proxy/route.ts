import { NextRequest, NextResponse, connection } from "next/server";

interface ProxyCacheEntry {
  data: Uint8Array;
  contentType: string;
}

const MAX_PROXY_CACHE_ITEMS = 60;
const MAX_PROXY_CACHE_BYTES = 15 * 1024 * 1024;
const proxyCache = new Map<string, ProxyCacheEntry>();
const inflightProxy = new Map<string, Promise<ProxyCacheEntry | { errorStatus: number } | null>>();
let proxyCacheBytes = 0;

function setProxyCacheEntry(url: string, entry: ProxyCacheEntry): void {
  if (entry.data.length > 3 * 1024 * 1024) return;
  const prev = proxyCache.get(url);
  if (prev) {
    proxyCacheBytes -= prev.data.length;
    proxyCache.delete(url);
  }
  while (
    proxyCache.size >= MAX_PROXY_CACHE_ITEMS ||
    proxyCacheBytes + entry.data.length > MAX_PROXY_CACHE_BYTES
  ) {
    const oldestKey = proxyCache.keys().next().value;
    if (!oldestKey) break;
    const oldest = proxyCache.get(oldestKey);
    if (oldest) proxyCacheBytes -= oldest.data.length;
    proxyCache.delete(oldestKey);
  }
  proxyCache.set(url, entry);
  proxyCacheBytes += entry.data.length;
}

export async function GET(request: NextRequest) {
  await connection();
  const rawUrl = request.nextUrl.searchParams.get("url");

  if (!rawUrl) {
    return new NextResponse("Missing url parameter", { status: 400 });
  }

  let targetUrl: URL;
  try {
    targetUrl = new URL(rawUrl);
  } catch {
    return new NextResponse("Invalid URL", { status: 400 });
  }

  // Only allow HTTP/HTTPS
  if (targetUrl.protocol !== "http:" && targetUrl.protocol !== "https:") {
    return new NextResponse("Invalid protocol", { status: 400 });
  }

  // SSRF Protection: Deny private/internal networks
  const hostname = targetUrl.hostname.toLowerCase();
  if (
    hostname === "localhost" ||
    hostname === "127.0.0.1" ||
    hostname === "::1" ||
    hostname.startsWith("10.") ||
    hostname.startsWith("192.168.") ||
    hostname.startsWith("172.16.") ||
    hostname.startsWith("169.254.")
  ) {
    return new NextResponse("Access to internal host is forbidden", { status: 403 });
  }

  const cacheKey = targetUrl.toString();
  const cached = proxyCache.get(cacheKey);
  if (cached) {
    proxyCache.delete(cacheKey);
    proxyCache.set(cacheKey, cached);
    return new NextResponse(new Uint8Array(cached.data), {
      status: 200,
      headers: {
        "Content-Type": cached.contentType,
        "Cache-Control": "public, max-age=31536000, immutable",
        "CDN-Cache-Control": "public, max-age=86400",
      },
    });
  }

  let pending = inflightProxy.get(cacheKey);
  if (!pending) {
    pending = (async (): Promise<ProxyCacheEntry | { errorStatus: number } | null> => {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 4000); // 4s cap so reverse proxy never stalls >5s

      try {
        const upstreamRes = await fetch(cacheKey, {
          signal: controller.signal,
          headers: {
            "User-Agent":
              "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
            Accept: "image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8",
          },
        });

        clearTimeout(timeoutId);

        if (!upstreamRes.ok) {
          return { errorStatus: upstreamRes.status };
        }

        const contentType = upstreamRes.headers.get("content-type") || "image/jpeg";
        const bytes = new Uint8Array(await upstreamRes.arrayBuffer());
        const entry = { data: bytes, contentType };
        setProxyCacheEntry(cacheKey, entry);
        return entry;
      } catch (err: unknown) {
        clearTimeout(timeoutId);
        console.error("Image proxy error fetching:", cacheKey, err);
        return null;
      }
    })().finally(() => {
      inflightProxy.delete(cacheKey);
    });

    inflightProxy.set(cacheKey, pending);
  }

  const result = await pending;
  if (result && "data" in result) {
    return new NextResponse(new Uint8Array(result.data), {
      status: 200,
      headers: {
        "Content-Type": result.contentType,
        "Cache-Control": "public, max-age=31536000, immutable",
        "CDN-Cache-Control": "public, max-age=86400",
      },
    });
  }

  if (result && "errorStatus" in result) {
    return new NextResponse(`Upstream returned ${result.errorStatus}`, {
      status: result.errorStatus,
    });
  }

  // Return a neat SVG fallback icon so the client UI renders gracefully
  const fallbackSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300" viewBox="0 0 400 300" fill="#f5f5f4">
      <rect width="400" height="300" fill="#f5f5f4"/>
      <path d="M175 140 L195 110 L225 150 L205 150 Z" fill="#d6d3d1"/>
      <text x="200" y="190" font-family="sans-serif" font-size="12" fill="#a8a29e" text-anchor="middle">Foto Tidak Dapat Dimuat</text>
    </svg>`;
  return new NextResponse(fallbackSvg, {
    status: 200,
    headers: {
      "Content-Type": "image/svg+xml",
      "Cache-Control": "public, max-age=60",
    },
  });
}
