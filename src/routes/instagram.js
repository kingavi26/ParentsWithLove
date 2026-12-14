const express = require("express");
const { Readable } = require("stream");
const { getFeed, publicFeed, getImage, getVideoSource } = require("../instagram");

const router = express.Router();

// Public: the landing page's "From our founder" Instagram section reads
// this. Returns { available:false } until INSTAGRAM_ACCESS_TOKEN is set,
// and the page keeps the section hidden in that case.
router.get("/instagram", async (req, res) => {
  const data = await getFeed();
  res.set("Cache-Control", "public, max-age=300");
  res.json(publicFeed(data));
});

// Same-origin image proxy, limited to posts in the current cached feed —
// it can't be used to fetch arbitrary URLs.
router.get("/instagram/image/:id", async (req, res) => {
  const id = String(req.params.id || "");
  if (!/^\d{1,40}$/.test(id)) return res.status(404).end();
  try {
    const img = await getImage(id);
    if (!img) return res.status(404).end();
    res.set("Content-Type", img.type);
    res.set("Cache-Control", "public, max-age=3600");
    res.send(img.buf);
  } catch (err) {
    res.status(502).end();
  }
});

// Same-origin video stream for Reels, so they can play in the landing
// page's popup under the strict CSP (media-src 'self'). Limited to videos in
// the current cached feed. Range requests are passed through, so the browser
// can seek and only downloads what it plays. Nothing is stored on our side.
router.get("/instagram/video/:id", async (req, res) => {
  const id = String(req.params.id || "");
  if (!/^\d{1,40}$/.test(id)) return res.status(404).end();

  let src;
  try {
    src = await getVideoSource(id);
  } catch (err) {
    src = null;
  }
  if (!src) return res.status(404).end();

  const controller = new AbortController();
  res.on("close", () => {
    if (!res.writableEnded) controller.abort();
  });

  let upstream;
  try {
    const headers = {};
    if (typeof req.headers.range === "string" && /^bytes=\d*-\d*$/.test(req.headers.range)) {
      headers.Range = req.headers.range;
    }
    upstream = await fetch(src, { headers, signal: controller.signal });
  } catch (err) {
    if (!controller.signal.aborted) console.warn(`[instagram] video ${id} failed: ${err.message}`);
    return res.headersSent ? res.end() : res.status(502).end();
  }

  const type = upstream.headers.get("content-type") || "";
  const okType = type.startsWith("video/") || type === "application/octet-stream" || type === "";
  if ((upstream.status !== 200 && upstream.status !== 206) || !okType || !upstream.body) {
    console.warn(`[instagram] video ${id} failed: HTTP ${upstream.status} ${type}`);
    if (upstream.body) upstream.body.cancel().catch(() => {});
    return res.status(upstream.status === 416 ? 416 : 502).end();
  }

  res.status(upstream.status);
  res.set("Content-Type", type.startsWith("video/") ? type : "video/mp4");
  res.set("Accept-Ranges", "bytes");
  res.set("Cache-Control", "public, max-age=3600");
  ["content-length", "content-range"].forEach((h) => {
    const v = upstream.headers.get(h);
    if (v) res.set(h, v);
  });

  Readable.fromWeb(upstream.body)
    .on("error", () => res.destroy())
    .pipe(res);
});

module.exports = router;
