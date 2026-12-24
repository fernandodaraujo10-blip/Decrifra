"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.imageProxy = void 0;
const https_1 = require("firebase-functions/v2/https");
const ALLOWED_HOSTS = new Set([
    "image.tmdb.org",
    "m.media-amazon.com",
    "ia.media-imdb.com",
    "covers.openlibrary.org",
    "books.google.com",
    "books.googleusercontent.com",
    "upload.wikimedia.org",
    "is1-ssl.mzstatic.com",
    "is2-ssl.mzstatic.com",
    "is3-ssl.mzstatic.com",
    "is4-ssl.mzstatic.com",
    "is5-ssl.mzstatic.com",
    "e-cdns-images.dzcdn.net",
    "cdn-images.dzcdn.net",
    "api.deezer.com",
    "decifra-premium.web.app",
]);
/**
 * Proxy seguro de imagens com CORS aberto para permitir que o gerador de PDF
 * no navegador (jsPDF) embuta pôsteres, capas e cenas reais sem bloqueio de CORS.
 */
exports.imageProxy = (0, https_1.onRequest)({
    region: "southamerica-east1",
    cors: true,
    memory: "256MiB",
    timeoutSeconds: 20,
}, async (req, res) => {
    const rawUrl = String(req.query.url || "").trim();
    if (!rawUrl) {
        res.status(400).send("Missing url parameter");
        return;
    }
    let parsed;
    try {
        parsed = new URL(rawUrl);
    }
    catch {
        res.status(400).send("Invalid url");
        return;
    }
    if ((parsed.protocol !== "https:" && parsed.protocol !== "http:") || !ALLOWED_HOSTS.has(parsed.hostname)) {
        res.status(403).send("Host not allowed");
        return;
    }
    try {
        const upstream = await fetch(parsed.toString(), {
            headers: { "User-Agent": "DecifraDaVinci-PDF/1.0" },
        });
        if (!upstream.ok) {
            res.status(upstream.status).send("Upstream image error");
            return;
        }
        const contentType = upstream.headers.get("content-type") || "image/jpeg";
        if (!contentType.startsWith("image/")) {
            res.status(415).send("Unsupported media type");
            return;
        }
        const arrayBuf = await upstream.arrayBuffer();
        res.set("Access-Control-Allow-Origin", "*");
        res.set("Content-Type", contentType);
        res.set("Cache-Control", "public, max-age=604800");
        res.status(200).send(Buffer.from(arrayBuf));
    }
    catch (err) {
        console.error("imageProxy error:", err);
        res.status(502).send("Failed to fetch image");
    }
});
//# sourceMappingURL=imageProxy.js.map