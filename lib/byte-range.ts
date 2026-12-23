/** Answers a `Range` request from a full response. Safari on iPhone does not play a video without this. */
export async function sliceRange(full: Response, range: string | null): Promise<Response> {
  const [, first, last] = /^bytes=(\d*)-(\d*)$/.exec(range ?? "") ?? [];
  if (full.status !== 200 || (!first && !last)) return full;

  const file = await full.arrayBuffer();
  const start = first ? Number(first) : Math.max(0, file.byteLength - Number(last));
  const end = first && last ? Math.min(Number(last), file.byteLength - 1) : file.byteLength - 1;
  const headers = new Headers(full.headers);
  if (start > end) {
    headers.set("Content-Range", `bytes */${file.byteLength}`);
    headers.delete("Content-Length");
    return new Response(null, { status: 416, headers });
  }
  headers.set("Content-Range", `bytes ${start}-${end}/${file.byteLength}`);
  headers.set("Content-Length", String(end - start + 1));
  return new Response(file.slice(start, end + 1), { status: 206, headers });
}
