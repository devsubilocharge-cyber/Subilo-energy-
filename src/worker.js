function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[c]);
}

function thanksPage(title, backHref) {
  return `<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(title)}</title>
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <style>body{font-family:system-ui,sans-serif;background:#0b1620;color:#fff;display:flex;min-height:100vh;align-items:center;justify-content:center;text-align:center;padding:24px}
  a{color:#4fd1c5}</style></head>
  <body><div><h1>${escapeHtml(title)}</h1><p>We've received your message and will get back to you soon.</p>
  <p><a href="${backHref}">Back to subiloenergy.com</a></p></div></body></html>`;
}

async function sendViaResend(env, { subject, lines }) {
  const text = lines.filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`).join("\n");
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: env.RESEND_FROM_ADDRESS,
      to: env.CONTACT_TO_ADDRESS,
      subject,
      text,
    }),
  });
  if (!response.ok) {
    throw new Error(`Resend API error: ${response.status} ${await response.text()}`);
  }
}

async function handleFormSubmission(request, env, { subject, fields, title }) {
  if (request.method !== "POST") {
    return new Response("Method not allowed", { status: 405 });
  }
  const form = await request.formData();
  const name = (form.get("name") || "").toString().trim();
  const email = (form.get("email") || "").toString().trim();
  const message = (form.get("message") || "").toString().trim();
  if (!name || !email || !message) {
    return new Response("Please fill in your name, email and message.", { status: 400 });
  }
  const lines = [
    ["Name", name],
    ["Email", email],
    ...fields.map((f) => [f.label, (form.get(f.name) || "").toString().trim()]),
    ["Message", message],
  ];
  try {
    await sendViaResend(env, { subject, lines });
  } catch (err) {
    console.error(err);
    return new Response("Sorry, something went wrong sending your message. Please try again shortly.", { status: 502 });
  }
  return new Response(thanksPage(title, "/"), {
    headers: { "Content-Type": "text/html; charset=utf-8" },
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/api/contact") {
      return handleFormSubmission(request, env, {
        subject: "New contact form message - subiloenergy.com",
        fields: [{ name: "subject", label: "Subject" }],
        title: "Message sent!",
      });
    }

    if (url.pathname === "/api/register") {
      return handleFormSubmission(request, env, {
        subject: "New distributor registration - subiloenergy.com",
        fields: [
          { name: "shop", label: "Store name" },
          { name: "town", label: "Town" },
        ],
        title: "Registration received!",
      });
    }

    return env.ASSETS.fetch(request);
  },
};
