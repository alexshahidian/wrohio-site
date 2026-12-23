import {
  readCookieMap,
  searchTwinsburgListings,
  sessionCookie
} from "../_matrix.js";

export async function onRequestGet(context) {
  const cookieMap = readCookieMap(context.request);
  try {
    const result = await searchTwinsburgListings(cookieMap);
    if (!result.html || result.html.indexOf("Twinsburg, Ohio 44087") === -1) {
      return new Response("Twinsburg listings could not be loaded just now.", {
        status: 502,
        headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" }
      });
    }
    return new Response(result.html, {
      status: 200,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store",
        "Set-Cookie": sessionCookie(cookieMap, context.request)
      }
    });
  } catch (error) {
    return new Response("Twinsburg listings could not be loaded just now.", {
      status: 502,
      headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" }
    });
  }
}
