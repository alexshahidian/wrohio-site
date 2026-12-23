import { proxyMatrixRequest, readCookieMap } from "./_matrix.js";

export async function onRequest(context) {
  const pathname = new URL(context.request.url).pathname;
  if (/^\/(matrix|mediaserver)\//i.test(pathname)) {
    const cookieMap = readCookieMap(context.request);
    try {
      return await proxyMatrixRequest(context.request, cookieMap);
    } catch (error) {
      return new Response("Matrix asset could not be loaded.", {
        status: 502,
        headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" }
      });
    }
  }
  return context.next();
}
