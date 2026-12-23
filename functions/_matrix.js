const MATRIX_ORIGIN = "https://now.mlsmatrix.com";
const IDX = "31032dc9";
const COOKIE_NAME = "wr_mtx";

export function readCookieMap(request) {
  const header = request.headers.get("Cookie") || "";
  for (const part of header.split(";")) {
    const trimmed = part.trim();
    if (!trimmed.startsWith(COOKIE_NAME + "=")) continue;
    try {
      const parsed = JSON.parse(decodeURIComponent(trimmed.slice(COOKIE_NAME.length + 1)));
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch (error) {
      return {};
    }
  }
  return {};
}

export function cookieHeader(cookieMap) {
  return Object.keys(cookieMap)
    .map((name) => name + "=" + cookieMap[name])
    .join("; ");
}

export function applySetCookies(cookieMap, response) {
  const raw = typeof response.headers.getSetCookie === "function"
    ? response.headers.getSetCookie()
    : [];
  const fallback = response.headers.get("set-cookie");
  const list = raw.length ? raw : fallback ? [fallback] : [];
  for (const entry of list) {
    const first = String(entry).split(";", 1)[0];
    const eq = first.indexOf("=");
    if (eq <= 0) continue;
    const name = first.slice(0, eq).trim();
    const value = first.slice(eq + 1).trim();
    if (!name) continue;
    if (/^(max-age|expires|path|domain|secure|httponly|samesite)$/i.test(name)) continue;
    cookieMap[name] = value;
  }
  return cookieMap;
}

export function sessionCookie(cookieMap, request) {
  const secure = new URL(request.url).protocol === "https:" ? "; Secure" : "";
  return (
    COOKIE_NAME +
    "=" +
    encodeURIComponent(JSON.stringify(cookieMap)) +
    "; Path=/; HttpOnly; SameSite=Lax" +
    secure
  );
}

export function rewriteMatrixUrls(text) {
  return String(text)
    .split(MATRIX_ORIGIN).join("")
    .split("http://now.mlsmatrix.com").join("")
    .replace(/\/Matrix\/\//g, "/Matrix/")
    .replace(/\/matrix\//g, "/Matrix/");
}

export function allowedMatrixPath(pathname) {
  const path = pathname.toLowerCase();
  return path.startsWith("/matrix/") || path.startsWith("/mediaserver/");
}

export async function matrixFetch(url, init, cookieMap) {
  const headers = new Headers(init && init.headers ? init.headers : {});
  if (!headers.has("User-Agent")) {
    headers.set("User-Agent", "Mozilla/5.0 (compatible; WrohioTwinsburgIDX/1.0)");
  }
  const cookies = cookieHeader(cookieMap);
  if (cookies) headers.set("Cookie", cookies);
  const response = await fetch(url, {
    method: (init && init.method) || "GET",
    headers,
    body: init && init.body,
    redirect: "manual"
  });
  applySetCookies(cookieMap, response);
  return response;
}

export async function matrixFetchFollow(url, init, cookieMap) {
  let current = url;
  let method = (init && init.method) || "GET";
  let body = init && init.body;
  const headers = init && init.headers ? init.headers : {};
  for (let i = 0; i < 6; i++) {
    const response = await matrixFetch(current, { method, body, headers }, cookieMap);
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("Location");
      if (!location) return response;
      current = new URL(location, current).toString();
      if (!current.startsWith(MATRIX_ORIGIN + "/")) {
        return response;
      }
      if (response.status === 303 || ((response.status === 301 || response.status === 302) && method !== "GET" && method !== "HEAD")) {
        method = "GET";
        body = undefined;
      }
      continue;
    }
    return response;
  }
  throw new Error("Matrix redirected too many times.");
}

function attr(tag, name) {
  const match = tag.match(new RegExp(name + "\\s*=\\s*(\"([^\"]*)\"|'([^']*)'|([^\\s>]+))", "i"));
  if (!match) return null;
  return match[2] != null ? match[2] : match[3] != null ? match[3] : match[4];
}

function decodeAttr(value) {
  return String(value || "")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, "\"")
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
}

export function extractFormFields(html) {
  const fields = [];
  const inputRe = /<input\b[^>]*>/gi;
  let match;
  while ((match = inputRe.exec(html))) {
    const tag = match[0];
    const name = attr(tag, "name");
    if (!name) continue;
    const type = (attr(tag, "type") || "text").toLowerCase();
    if (type === "submit" || type === "image" || type === "button" || type === "reset") continue;
    if (type === "checkbox" || type === "radio") {
      if (/\schecked\b/i.test(tag)) fields.push([name, decodeAttr(attr(tag, "value") || "on")]);
      continue;
    }
    fields.push([name, decodeAttr(attr(tag, "value") || "")]);
  }

  const selectRe = /<select\b([^>]*)>([\s\S]*?)<\/select>/gi;
  while ((match = selectRe.exec(html))) {
    const name = attr(match[1], "name");
    if (!name) continue;
    const multiple = /\smultiple\b/i.test(match[1]);
    const options = [];
    const selected = [];
    const optionRe = /<option\b([^>]*)>/gi;
    let optionMatch;
    while ((optionMatch = optionRe.exec(match[2]))) {
      const value = decodeAttr(attr(optionMatch[1], "value") || "");
      options.push(value);
      if (/\sselected\b/i.test(optionMatch[1])) selected.push(value);
    }
    if (selected.length) {
      for (const value of selected) fields.push([name, value]);
    } else if (!multiple && options.length) {
      fields.push([name, options[0]]);
    }
  }
  return fields;
}

export async function searchTwinsburgListings(cookieMap) {
  const start = await matrixFetchFollow(
    MATRIX_ORIGIN + "/Matrix/public/IDX.aspx?idx=" + IDX,
    { method: "GET" },
    cookieMap
  );
  const searchHtml = await start.text();
  const fields = extractFormFields(searchHtml);
  fields.push(["Fm75_Ctrl88_LB", "108"]);
  fields.push(["Fm75_Ctrl101_LB", "6262"]);
  fields.push(["_ctl0$m_lnkSearchHeader", "Apply"]);
  const body = new URLSearchParams();
  for (const [name, value] of fields) body.append(name, value);
  const result = await matrixFetchFollow(
    MATRIX_ORIGIN + "/Matrix/Public/IDXMap.aspx?L=1&idx=" + IDX,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Origin: MATRIX_ORIGIN,
        Referer: MATRIX_ORIGIN + "/Matrix/Public/IDXMap.aspx?count=1&idx=" + IDX
      },
      body: body.toString()
    },
    cookieMap
  );
  const html = rewriteMatrixUrls(await result.text());
  return { status: result.status, html };
}

export async function proxyMatrixRequest(request, cookieMap) {
  const incoming = new URL(request.url);
  if (!allowedMatrixPath(incoming.pathname)) {
    return new Response("Not found", { status: 404 });
  }
  const matrixPath = incoming.pathname
    .replace(/\/{2,}/g, "/")
    .replace(/^\/matrix\//i, "/Matrix/")
    .replace(/^\/mediaserver\//i, "/mediaserver/");
  const target = MATRIX_ORIGIN + matrixPath + incoming.search;
  const headers = new Headers();
  const contentType = request.headers.get("Content-Type");
  if (contentType) headers.set("Content-Type", contentType);
  for (const name of ["Accept", "X-MicrosoftAjax", "X-Requested-With", "Cache-Control"]) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }
  headers.set("Referer", MATRIX_ORIGIN + "/Matrix/Public/IDXMap.aspx?L=1&idx=" + IDX);
  headers.set("Origin", MATRIX_ORIGIN);
  const init = { method: request.method, headers };
  if (request.method !== "GET" && request.method !== "HEAD") {
    init.body = await request.arrayBuffer();
  }
  const response = await matrixFetchFollow(target, init, cookieMap);
  const responseType = response.headers.get("Content-Type") || "application/octet-stream";
  const outHeaders = new Headers();
  outHeaders.set("Content-Type", responseType);
  outHeaders.set("Cache-Control", "no-store");
  outHeaders.set("Set-Cookie", sessionCookie(cookieMap, request));
  if (/text\/html|javascript|json|css|xml|text\/plain/i.test(responseType)) {
    const text = await response.text();
    const isAjaxDelta = /^\d+\|#\|\|/.test(text);
    return new Response(isAjaxDelta ? text : rewriteMatrixUrls(text), {
      status: response.status,
      headers: outHeaders
    });
  }
  return new Response(response.body, { status: response.status, headers: outHeaders });
}

export { IDX, MATRIX_ORIGIN };
