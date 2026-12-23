const MATRIX_ORIGIN = "https://now.mlsmatrix.com";
const IDX = "31032dc9";
const SEARCH_ACTION = MATRIX_ORIGIN + "/Matrix/Public/IDXMap.aspx?L=1&idx=" + IDX;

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

function escapeHtml(value) {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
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

async function matrixFetchFollow(url) {
  let current = url;
  for (let i = 0; i < 6; i++) {
    const response = await fetch(current, {
      method: "GET",
      headers: { "User-Agent": "Mozilla/5.0 (compatible; WrohioTwinsburgIDX/1.0)" },
      redirect: "manual"
    });
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("Location");
      if (!location) return response;
      current = new URL(location, current).toString();
      if (!current.startsWith(MATRIX_ORIGIN + "/")) return response;
      continue;
    }
    return response;
  }
  throw new Error("Matrix redirected too many times.");
}

export async function twinsburgSearchFormHtml() {
  const start = await matrixFetchFollow(MATRIX_ORIGIN + "/Matrix/public/IDX.aspx?idx=" + IDX);
  const searchHtml = await start.text();
  const fields = extractFormFields(searchHtml);
  fields.push(["Fm75_Ctrl88_LB", "108"]);
  fields.push(["Fm75_Ctrl101_LB", "6262"]);
  fields.push(["_ctl0$m_lnkSearchHeader", "Apply"]);
  if (!fields.some(([name]) => name === "__VIEWSTATE") || !fields.some(([name]) => name === "__RequestVerificationToken")) {
    throw new Error("Matrix search form was incomplete.");
  }
  const inputs = fields
    .map(([name, value]) => '<input type="hidden" name="' + escapeHtml(name) + '" value="' + escapeHtml(value) + '">')
    .join("");
  return (
    "<!doctype html><html lang=\"en\"><head><meta charset=\"utf-8\"><title>Twinsburg homes for sale</title></head><body>" +
    "<form id=\"twinsburg-search\" method=\"post\" action=\"" + SEARCH_ACTION + "\">" +
    inputs +
    "<button type=\"submit\">Show Twinsburg homes</button>" +
    "</form>" +
    "<script>document.getElementById(\"twinsburg-search\").submit();</script>" +
    "</body></html>"
  );
}
