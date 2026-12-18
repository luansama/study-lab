/**
 * Study Lab - Cloudflare Worker Proxy nhận báo cáo lỗi từ GitHub Pages
 * Giữ bí mật (DISCORD_WEBHOOK_URL, TELEGRAM_BOT_TOKEN, ADMIN_API_URL...) ở biến môi trường.
 * Hoàn toàn không lộ key/token trên repo GitHub public.
 */

// Thay bằng URL GitHub Pages thật của bạn (không có dấu / ở cuối)
const ALLOWED_ORIGINS = [
  "https://luansama.github.io",
  "http://localhost:5500",
  "http://127.0.0.1:5500"
];

function getCorsHeaders(origin) {
  const allowOrigin = ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0];
  return {
    "Access-Control-Allow-Origin": allowOrigin,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Vary": "Origin"
  };
}

function jsonResponse(body, status, corsHeaders) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      ...corsHeaders
    }
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get("Origin") || "";
    const corsHeaders = getCorsHeaders(origin);

    // Preflight CORS
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    if (url.pathname !== "/report" || request.method !== "POST") {
      return jsonResponse({ error: "Not found" }, 404, corsHeaders);
    }

    // Chặn domain lạ (trừ khi bạn muốn mở rộng thêm trong ALLOWED_ORIGINS)
    if (origin && !ALLOWED_ORIGINS.includes(origin)) {
      return jsonResponse({ error: "Origin không được phép." }, 403, corsHeaders);
    }

    let body;
    try {
      body = await request.json();
    } catch {
      return jsonResponse({ error: "Dữ liệu JSON không hợp lệ." }, 400, corsHeaders);
    }

    const message = String(body.message || "").trim().slice(0, 1000);
    const category = String(body.category || "Khác").trim().slice(0, 120);
    const labTitle = String(body.labTitle || body.labId || "Study Lab").trim().slice(0, 160);
    const labId = String(body.labId || "unknown").trim().slice(0, 100);
    const contact = String(body.contact || "Ẩn danh").trim().slice(0, 80);
    const pageUrl = String(body.pageUrl || "").trim().slice(0, 300);
    const screen = String(body.screen || "unknown").trim().slice(0, 40);
    const timestamp = String(body.timestamp || new Date().toISOString());

    if (message.length < 5) {
      return jsonResponse({ error: "Nội dung mô tả quá ngắn." }, 400, corsHeaders);
    }

    const formattedText = [
      "🚩 **BÁO CÁO LỖI STUDY LAB**",
      `• **Thí nghiệm:** ${labTitle} (\`${labId}\`)`,
      `• **Loại lỗi:** ${category}`,
      `• **Mô tả:** ${message}`,
      `• **Liên hệ:** ${contact}`,
      `• **Màn hình:** ${screen}`,
      `• **URL:** ${pageUrl}`,
      `• **Thời gian:** ${timestamp}`
    ].join("\n");

    const tasks = [];

    // Kênh 1: Discord Webhook (khai báo secret: DISCORD_WEBHOOK_URL)
    if (env.https://discord.com/api/webhooks/1583468872730681470/Ku6AOZ-Zt2YNbTKxIT6fdT4uQ8RmBac_XrCxGH7_6s801Ai2qc1VXqAW-8QNHY-lhc_N) {
      tasks.push(
        fetch(env.https://discord.com/api/webhooks/1583468872730681470/Ku6AOZ-Zt2YNbTKxIT6fdT4uQ8RmBac_XrCxGH7_6s801Ai2qc1VXqAW-8QNHY-lhc_N, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ content: formattedText })
        })
      );
    }


    if (tasks.length === 0) {
      return jsonResponse(
        { error: "Worker chưa được cấu hình biến môi trường (DISCORD_WEBHOOK_URL / TELEGRAM_BOT_TOKEN / ADMIN_API_URL)." },
        500,
        corsHeaders
      );
    }

    const results = await Promise.allSettled(tasks);
    const anyOk = results.some(r => r.status === "fulfilled" && r.value.ok);

    if (!anyOk) {
      return jsonResponse({ error: "Không thể chuyển tiếp báo cáo tới kênh quản trị." }, 502, corsHeaders);
    }

    return jsonResponse({ ok: true }, 200, corsHeaders);
  }
};
