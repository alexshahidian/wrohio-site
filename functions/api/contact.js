const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function json(body, status) {
  return new Response(JSON.stringify(body), {
    status: status || 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store"
    }
  });
}

function clean(value, max) {
  return String(value == null ? "" : value).replace(/\s+/g, " ").trim().slice(0, max);
}

async function readPayload(request) {
  const type = request.headers.get("content-type") || "";
  if (type.includes("application/json")) {
    return await request.json();
  }
  const form = await request.formData();
  const payload = {};
  for (const [key, value] of form.entries()) {
    payload[key] = typeof value === "string" ? value : "";
  }
  return payload;
}

export async function onRequestPost(context) {
  const { request, env } = context;
  let payload;
  try {
    payload = await readPayload(request);
  } catch (error) {
    return json({ ok: false, error: "Please send the form again." }, 400);
  }

  const honeypot = clean(payload.company || payload.website || payload.hp, 200);
  if (honeypot) {
    return json({ ok: true });
  }

  const name = clean(payload.name, 120);
  const email = clean(payload.email, 180).toLowerCase();
  const phone = clean(payload.phone, 40);
  const inquiryType = clean(payload.inquiryType || payload.topic || "General", 80);
  const message = String(payload.message || payload.note || "").trim().slice(0, 5000);
  const address = clean(payload.address, 200);

  if (name.length < 2) {
    return json({ ok: false, error: "Please enter your name." }, 400);
  }
  if (!EMAIL_RE.test(email)) {
    return json({ ok: false, error: "Please enter a valid email address." }, 400);
  }
  if (message.length < 8) {
    return json({ ok: false, error: "Please include a short message so we know how to help." }, 400);
  }

  const accountId = env.CF_ACCOUNT_ID;
  const token = env.CF_EMAIL_API_TOKEN;
  const to = env.CONTACT_TO_EMAIL || "info@wrohio.com";
  const from = env.CONTACT_FROM_EMAIL || "info@wrohio.com";

  if (!accountId || !token) {
    return json({
      ok: false,
      error: "This preview cannot send mail yet. Please call (216) 767-6078 or email info@wrohio.com and we will get right back to you."
    }, 503);
  }

  const subject = "wrohio.com inquiry: " + inquiryType + " from " + name;
  const text = [
    "New inquiry from wrohio.com",
    "",
    "Name: " + name,
    "Email: " + email,
    "Phone: " + (phone || "not provided"),
    "Inquiry type: " + inquiryType,
    address ? "Address: " + address : "",
    "",
    message
  ].filter(Boolean).join("\n");

  const html = "<p>New inquiry from wrohio.com</p>"
    + "<p><strong>Name:</strong> " + escapeHtml(name) + "<br>"
    + "<strong>Email:</strong> " + escapeHtml(email) + "<br>"
    + "<strong>Phone:</strong> " + escapeHtml(phone || "not provided") + "<br>"
    + "<strong>Inquiry type:</strong> " + escapeHtml(inquiryType)
    + (address ? "<br><strong>Address:</strong> " + escapeHtml(address) : "")
    + "</p><p>" + escapeHtml(message).replace(/\n/g, "<br>") + "</p>";

  const response = await fetch(
    "https://api.cloudflare.com/client/v4/accounts/" + accountId + "/email/sending/send",
    {
      method: "POST",
      headers: {
        Authorization: "Bearer " + token,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        to: to,
        from: from,
        reply_to: email,
        subject: subject,
        text: text,
        html: html
      })
    }
  );

  let result = null;
  try {
    result = await response.json();
  } catch (error) {
    result = null;
  }

  if (!response.ok || !result || result.success === false) {
    return json({
      ok: false,
      error: "We could not send that just now. Please call (216) 767-6078 or email info@wrohio.com."
    }, 502);
  }

  return json({ ok: true });
}

export async function onRequestOptions() {
  return new Response(null, { status: 204 });
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
