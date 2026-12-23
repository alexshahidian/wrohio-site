import { twinsburgSearchFormHtml } from "../_matrix.js";

export async function onRequestGet() {
  try {
    const html = await twinsburgSearchFormHtml();
    return new Response(html, {
      status: 200,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store"
      }
    });
  } catch (error) {
    return new Response("Twinsburg listings could not be loaded just now.", {
      status: 502,
      headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" }
    });
  }
}
