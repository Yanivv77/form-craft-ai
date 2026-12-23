import app from "./.open-next/worker.js";
import { sliceRange } from "./lib/byte-range";

/** The Cloudflare entry. Static files skip it, except the videos, because Cloudflare ignores `Range` on static files. */
const worker = {
  async fetch(request, env, ctx) {
    if (!new URL(request.url).pathname.endsWith(".mp4")) return app.fetch(request, env, ctx);
    const response = await sliceRange(await env.ASSETS.fetch(request), request.headers.get("Range"));
    const video = new Response(response.body, response);
    video.headers.set("Accept-Ranges", "bytes");
    return video;
  },
};

export default worker;
