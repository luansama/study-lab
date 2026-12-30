/**
 * Study Lab - Cloudflare Worker nhận báo cáo lỗi từ GitHub Pages
 * DISCORD_WEBHOOK_URL đặt trong biến môi trường (Secret) của Worker.
 */

// Origin chỉ gồm giao thức + tên miền, không có đường dẫn hay dấu / cuối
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
    headers: { "Content-Type": "application/json; charset=utf-8", ...corsHeaders }
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get("Origin") || "";
    const corsHeaders = getCorsHeaders(origin);

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders });
    }
    if (url.pathname !== "/report" || request.method !== "POST") {
      return jsonResponse({ error: "Not found" }, 404, corsHeaders);
    }
    if (!ALLOWED_ORIGINS.includes(origin)) {
      return jsonResponse({ error: "Origin không được phép." }, 403, corsHeaders);
    }

    let body;
    try {
      body = await request.json();
    } catch {
      body = null;
    }
    if (!body || typeof body !== "object") {
      return jsonResponse({ error: "Dữ liệu JSON không hợp lệ." }, 400, corsHeaders);
    }

    const clean = (value, fallback, max) => String(value || fallback).trim().slice(0, max);
    const message = clean(body.message, "", 1000);
    const category = clean(body.category, "Khác", 120);
    const labTitle = clean(body.labTitle || body.labId, "Study Lab", 160);
    const labId = clean(body.labId, "unknown", 100);
    const contact = clean(body.contact, "Ẩn danh", 80);
    const pageUrl = clean(body.pageUrl, "", 300);
    const screen = clean(body.screen, "unknown", 40);
    const timestamp = clean(body.timestamp, new Date().toISOString(), 40);

    if (message.length < 5) {
      return jsonResponse({ error: "Nội dung mô tả quá ngắn." }, 400, corsHeaders);
    }
    if (!env.DISCORD_WEBHOOK_URL) {
      return jsonResponse({ error: "Worker chưa được cấu hình DISCORD_WEBHOOK_URL." }, 500, corsHeaders);
    }

    const content = [
      "🚩 **BÁO CÁO LỖI STUDY LAB**",
      `• **Thí nghiệm:** ${labTitle} (\`${labId}\`)`,
      `• **Loại lỗi:** ${category}`,
      `• **Mô tả:** ${message}`,
      `• **Liên hệ:** ${contact}`,
      `• **Màn hình:** ${screen}`,
      `• **URL:** ${pageUrl}`,
      `• **Thời gian:** ${timestamp}`
    ].join("\n").slice(0, 2000); // Discord giới hạn 2000 ký tự

    try {
      const res = await fetch(env.DISCORD_WEBHOOK_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // Không cho nội dung người dùng ping @everyone hoặc thành viên
        body: JSON.stringify({ content, allowed_mentions: { parse: [] } })
      });
      if (!res.ok) throw new Error("Discord " + res.status);
    } catch (error) {
      console.error(error);
      return jsonResponse({ error: "Không thể chuyển tiếp báo cáo tới kênh quản trị." }, 502, corsHeaders);
    }

    return jsonResponse({ ok: true }, 200, corsHeaders);
  }
};
