import { communitySearchFormHtml } from "../_matrix.js";

export async function onRequestGet(context) {
  const slug = new URL(context.request.url).searchParams.get("city") || "";
  try {
    const html = await communitySearchFormHtml(slug);
    return new Response(html, {
      status: 200,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store"
      }
    });
  } catch (error) {
    return new Response("Community listings could not be loaded just now.", {
      status: 502,
      headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" }
    });
  }
}
