import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { requireApiUser } from "@/src/lib/auth-server.ts";
import { extractYouTubeVideoId, parseIsoDuration } from "@/src/lib/domain.ts";
import { db } from "@/src/db/index.ts";
import { videos } from "@/src/db/schema.ts";

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'")
    .replace(/&#(\d+);/g, (_m, n) => {
      const code = Number(n);
      return Number.isFinite(code) ? String.fromCodePoint(code) : "";
    });
}

function readMetaContent(
  html: string,
  attrName: "property" | "name" | "itemprop",
  key: string,
): string | null {
  const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const re1 = new RegExp(
    `<meta[^>]*${attrName}=["']${escaped}["'][^>]*content=["']([^"']*)["'][^>]*>`,
    "i",
  );
  const re2 = new RegExp(
    `<meta[^>]*content=["']([^"']*)["'][^>]*${attrName}=["']${escaped}["'][^>]*>`,
    "i",
  );
  const match = html.match(re1) || html.match(re2);
  return match?.[1] ? decodeHtmlEntities(match[1].trim()) : null;
}

function extractDurationFromWatchHtml(html: string): number | null {
  const lengthMatch = html.match(/"lengthSeconds":"(\d+)"/);
  if (lengthMatch) {
    const parsed = Number(lengthMatch[1]);
    if (Number.isSafeInteger(parsed) && parsed > 0) return parsed;
  }

  const approxMsMatch = html.match(/"approxDurationMs":"(\d+)"/);
  if (approxMsMatch) {
    const parsed = Math.round(Number(approxMsMatch[1]) / 1000);
    if (Number.isSafeInteger(parsed) && parsed > 0) return parsed;
  }

  const isoMeta = readMetaContent(html, "itemprop", "duration");
  if (isoMeta) {
    const parsed = parseIsoDuration(isoMeta);
    if (parsed && parsed > 0) return parsed;
  }

  return null;
}

export async function POST(req: Request) {
  const user = await requireApiUser(req);
  if (!user)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = await req.json();
    const rawUrl = typeof body?.url === "string" ? body.url.trim() : "";
    const skipDuplicateCheck = Boolean(body?.skipDuplicateCheck);
    const videoId = extractYouTubeVideoId(rawUrl);

    if (!videoId) {
      return NextResponse.json(
        { error: "Please enter a valid YouTube video URL." },
        { status: 400 },
      );
    }

    if (!skipDuplicateCheck) {
      const existing = await db
        .select({
          id: videos.id,
          originalTitle: videos.originalTitle,
          customTitle: videos.customTitle,
          thumbnailUrl: videos.thumbnailUrl,
        })
        .from(videos)
        .where(
          and(eq(videos.userId, user.id), eq(videos.youtubeVideoId, videoId)),
        )
        .limit(1);

      if (existing.length > 0) {
        return NextResponse.json(
          {
            duplicate: true,
            existingVideo: {
              id: existing[0].id,
              title:
                existing[0].customTitle?.trim() || existing[0].originalTitle,
              thumbnailUrl: existing[0].thumbnailUrl,
            },
            error: "This YouTube video is already in your Library.",
          },
          { status: 409 },
        );
      }
    }

    const canonicalUrl = `https://www.youtube.com/watch?v=${videoId}`;
    const oembedUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent(canonicalUrl)}&format=json`;

    let title = "";
    let channelName: string | null = null;
    let thumbnailUrl: string | null = null;
    let durationSeconds: number | null = null;
    let oembedStatus: number | null = null;

    // 1. Free YouTube oEmbed lookup (no API key required)
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 8000);
      const oembedRes = await fetch(oembedUrl, {
        signal: controller.signal,
        cache: "no-store",
      });
      clearTimeout(timer);
      oembedStatus = oembedRes.status;

      if (oembedRes.status === 401 || oembedRes.status === 403) {
        return NextResponse.json(
          { error: "This video is private or embedding is disabled." },
          { status: 422 },
        );
      }
      if (oembedRes.status === 404) {
        return NextResponse.json(
          { error: "Video not found. It may be deleted or unavailable." },
          { status: 404 },
        );
      }
      if (oembedRes.ok) {
        const oembed = (await oembedRes.json()) as {
          title?: string;
          author_name?: string;
          thumbnail_url?: string;
        };
        title = oembed.title?.trim() || "";
        channelName = oembed.author_name?.trim() || null;
        thumbnailUrl = oembed.thumbnail_url?.trim() || null;
      }
    } catch {
      // Fall back to OpenGraph / HTML metadata below.
    }

    // 2. Free OpenGraph + watch page HTML lookup for duration & fallback metadata
    try {
      const pageController = new AbortController();
      const pageTimer = setTimeout(() => pageController.abort(), 6000);
      const watchRes = await fetch(canonicalUrl, {
        signal: pageController.signal,
        headers: {
          "User-Agent": "Mozilla/5.0 (compatible; Litask/1.0)",
          "Accept-Language": "en-US,en;q=0.9",
        },
        cache: "no-store",
      });
      clearTimeout(pageTimer);

      if (watchRes.ok) {
        const html = await watchRes.text();
        durationSeconds = extractDurationFromWatchHtml(html);

        if (!title) {
          title =
            readMetaContent(html, "property", "og:title") ||
            readMetaContent(html, "name", "twitter:title") ||
            readMetaContent(html, "name", "title") ||
            "";
        }
        if (!thumbnailUrl) {
          thumbnailUrl =
            readMetaContent(html, "property", "og:image") ||
            readMetaContent(html, "name", "twitter:image") ||
            null;
        }
        if (!channelName) {
          const ownerMatch = html.match(/"ownerChannelName":"([^"]+)"/);
          const authorMatch = html.match(/"author":"([^"]+)"/);
          const linkAuthor = html.match(
            /<link[^>]*itemprop=["']name["'][^>]*content=["']([^"']*)["']/i,
          );
          channelName =
            (ownerMatch?.[1] && decodeHtmlEntities(ownerMatch[1])) ||
            (authorMatch?.[1] && decodeHtmlEntities(authorMatch[1])) ||
            (linkAuthor?.[1] && decodeHtmlEntities(linkAuthor[1])) ||
            null;
        }
      }
    } catch {
      // Keep whatever oEmbed already provided; never fabricate metadata.
    }

    if (!title && oembedStatus && oembedStatus >= 400) {
      return NextResponse.json(
        { error: "Failed to retrieve video metadata from YouTube." },
        { status: 502 },
      );
    }

    return NextResponse.json({
      youtubeVideoId: videoId,
      originalTitle: title,
      youtubeChannelName: channelName,
      thumbnailUrl:
        thumbnailUrl || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
      durationSeconds,
      durationAvailable: durationSeconds !== null,
      embedUrl: `https://www.youtube-nocookie.com/embed/${videoId}`,
    });
  } catch (error) {
    console.error("POST /api/youtube/metadata failed:", error);
    return NextResponse.json(
      { error: "Metadata lookup failed." },
      { status: 500 },
    );
  }
}
