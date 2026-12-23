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

const GENERAL_IDX = "90b72dc8";

const COMMUNITY_SEARCHES = {
  macedonia: { label: "Macedonia", city: "5387" },
  "cuyahoga-falls": { label: "Cuyahoga Falls", city: "4766" },
  hudson: { label: "Hudson", city: "5169" },
  "chagrin-falls": { label: "Chagrin Falls", city: "4635", zip: "44022" },
  "bainbridge-township": { label: "Bainbridge Township", township: "Bainbridge Twp" },
  aurora: { label: "Aurora", city: "4368" },
  solon: { label: "Solon", city: "6099" }
};

function formAction(html) {
  const match = html.match(/<form\b[^>]*action\s*=\s*("([^"]*)"|'([^']*)')/i);
  if (!match) throw new Error("Matrix search form action was missing.");
  const action = decodeAttr(match[2] != null ? match[2] : match[3]);
  if (action.startsWith("https://now.mlsmatrix.com/")) return action;
  if (action.startsWith("/")) return MATRIX_ORIGIN + action;
  throw new Error("Matrix search form action was not on the Matrix host.");
}

export async function communitySearchFormHtml(slug) {
  const search = COMMUNITY_SEARCHES[slug];
  if (!search) throw new Error("Unknown community search.");
  const start = await matrixFetchFollow(MATRIX_ORIGIN + "/Matrix/public/IDX.aspx?idx=" + GENERAL_IDX);
  const searchHtml = await start.text();
  const fields = extractFormFields(searchHtml).filter(([name, value]) => {
    if (name === "Fm100_Ctrl108_LB") return value === "108";
    if (name === "Fm100_Ctrl111_LB") return false;
    if (name === "Fm100_Ctrl60_DictionaryLookup") return false;
    if (name === "Fm100_Ctrl639_DictionaryLookup") return false;
    return true;
  });
  if (!fields.some(([name, value]) => name === "Fm100_Ctrl108_LB" && value === "108")) {
    fields.push(["Fm100_Ctrl108_LB", "108"]);
  }
  if (search.city) fields.push(["Fm100_Ctrl111_LB", search.city]);
  if (search.zip) fields.push(["Fm100_Ctrl60_DictionaryLookup", search.zip]);
  if (search.township) fields.push(["Fm100_Ctrl639_DictionaryLookup", search.township]);
  fields.push(["m_btnSearch", "Search"]);
  if (!fields.some(([name]) => name === "__VIEWSTATE")) {
    throw new Error("Matrix search form was incomplete.");
  }
  const action = formAction(searchHtml);
  const inputs = fields
    .map(([name, value]) => '<input type="hidden" name="' + escapeHtml(name) + '" value="' + escapeHtml(value) + '">')
    .join("");
  const formId = slug + "-search";
  return (
    "<!doctype html><html lang=\"en\"><head><meta charset=\"utf-8\"><title>" + escapeHtml(search.label) + " homes for sale</title></head><body>" +
    "<form id=\"" + formId + "\" method=\"post\" action=\"" + escapeHtml(action) + "\">" +
    inputs +
    "<button type=\"submit\">Show " + escapeHtml(search.label) + " homes</button>" +
    "</form>" +
    "<script>document.getElementById(\"" + formId + "\").submit();</script>" +
    "</body></html>"
  );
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
