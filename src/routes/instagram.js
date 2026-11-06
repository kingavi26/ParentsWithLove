const express = require("express");
const { getFeed, publicFeed, getImage } = require("../instagram");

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

module.exports = router;
