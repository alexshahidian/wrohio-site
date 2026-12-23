import { proxyMatrixRequest, readCookieMap } from "../_matrix.js";

export async function onRequest(context) {
  const cookieMap = readCookieMap(context.request);
  try {
    return await proxyMatrixRequest(context.request, cookieMap);
  } catch (error) {
    return new Response("Matrix media could not be loaded.", {
      status: 502,
      headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" }
    });
  }
}
