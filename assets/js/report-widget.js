/* =========================================================
   Study Lab - Widget Báo Cáo Lỗi (Frontend GitHub Pages)
   Gửi POST JSON tới Cloudflare Worker Proxy (không lộ secret ở client)
   ========================================================= */
(function () {
    'use strict';

    // === CẤU HÌNH DUY NHẤT BẠN CẦN THAY SAU KHI DEPLOY WORKER ===
    var REPORT_CONFIG = {
        // Thay URL bên dưới bằng URL Cloudflare Worker của bạn, ví dụ:
        // "https://study-lab-report.ten-tai-khoan.workers.dev/report"
        endpoint: "study-lab-report.luansama2k13.workers.dev",
        cooldownMs: 30000 // Chống bấm gửi liên tục (30 giây / lần trên cùng trình duyệt)
    };

    var COOLDOWN_KEY = "studylab_last_report_ts";

    function getExperimentInfo() {
        var path = window.location.pathname || "";
        var file = path.split("/").pop() || "index.html";
        var title = (document.title || file).replace(/\s+/g, " ").trim();
        return {
            labId: file.replace(/\.html$/i, ""),
            labFile: file,
            labTitle: title,
            pageUrl: window.location.href
        };
    }

    function isPlaceholderEndpoint() {
        return !REPORT_CONFIG.endpoint || REPORT_CONFIG.endpoint.indexOf("YOUR-WORKER-NAME") !== -1;
    }

    function createWidget() {
        if (document.getElementById("slReportFab")) return;

        var info = getExperimentInfo();

        // Nút nổi Báo cáo lỗi
        var fab = document.createElement("button");
        fab.type = "button";
        fab.id = "slReportFab";
        fab.className = "sl-report-fab";
        fab.setAttribute("aria-label", "Báo cáo lỗi thí nghiệm");
        fab.innerHTML = '<span class="sl-report-fab-icon">🚩</span><span>Báo cáo lỗi</span>';

        // Backdrop + Modal
        var backdrop = document.createElement("div");
        backdrop.id = "slReportBackdrop";
        backdrop.className = "sl-report-backdrop";
        backdrop.innerHTML = [
            '<div class="sl-report-modal" role="dialog" aria-modal="true" aria-labelledby="slReportTitle">',
            '  <div class="sl-report-header">',
            '    <div>',
            '      <h2 id="slReportTitle" class="sl-report-title">🚩 Báo cáo lỗi thí nghiệm</h2>',
            '      <p class="sl-report-subtitle">Báo cáo sẽ được gửi an toàn tới quản trị viên Study Lab.</p>',
            '    </div>',
            '    <button type="button" class="sl-report-close" id="slReportClose" aria-label="Đóng">&times;</button>',
            '  </div>',
            '  <div class="sl-report-meta">',
            '    <div><strong>Thí nghiệm:</strong> <span id="slReportLabName"></span></div>',
            '    <div style="margin-top:2px;color:#64748b;"><strong>Mã:</strong> <code id="slReportLabId"></code></div>',
            '  </div>',
            '  <form id="slReportForm" novalidate>',
            '    <div class="sl-report-field">',
            '      <label class="sl-report-label" for="slReportCategory">Loại vấn đề *</label>',
            '      <select id="slReportCategory" class="sl-report-select" required>',
            '        <option value="Lỗi hiển thị / giao diện">Lỗi hiển thị / giao diện (lệch nút, tràn màn hình)</option>',
            '        <option value="Lỗi mô phỏng / vật lý - hóa học">Lỗi mô phỏng / hiện tượng chưa đúng SGK</option>',
            '        <option value="Lỗi nút bấm / âm thanh / fullscreen">Lỗi nút bấm / âm thanh / toàn màn hình</option>',
            '        <option value="Góp ý cải thiện nội dung">Góp ý cải thiện nội dung thí nghiệm</option>',
            '        <option value="Khác">Khác</option>',
            '      </select>',
            '    </div>',
            '    <div class="sl-report-field">',
            '      <label class="sl-report-label" for="slReportMessage">Mô tả chi tiết *</label>',
            '      <textarea id="slReportMessage" class="sl-report-textarea" maxlength="1000" required placeholder="Ví dụ: Trên điện thoại khi bấm Toàn màn hình thì nút bị che..."></textarea>',
            '    </div>',
            '    <div class="sl-report-field">',
            '      <label class="sl-report-label" for="slReportContact">Tên / Liên hệ (không bắt buộc)</label>',
            '      <input id="slReportContact" type="text" class="sl-report-input" maxlength="80" placeholder="Ví dụ: Minh 8A hoặc email/Zalo nếu muốn phản hồi" />',
            '    </div>',
            '    <div class="sl-report-hp" aria-hidden="true">',
            '      <label for="slReportWebsite">Website</label>',
            '      <input id="slReportWebsite" type="text" tabindex="-1" autocomplete="off" />',
            '    </div>',
            '    <div id="slReportStatus" class="sl-report-status" role="status"></div>',
            '    <div class="sl-report-actions">',
            '      <button type="button" class="sl-report-btn sl-report-btn-cancel" id="slReportCancel">Hủy</button>',
            '      <button type="submit" class="sl-report-btn sl-report-btn-submit" id="slReportSubmit">Gửi báo cáo</button>',
            '    </div>',
            '  </form>',
            '</div>'
        ].join("\n");

        document.body.appendChild(fab);
        document.body.appendChild(backdrop);

        var nameEl = document.getElementById("slReportLabName");
        var idEl = document.getElementById("slReportLabId");
        nameEl.textContent = info.labTitle;
        idEl.textContent = info.labId;

        var form = document.getElementById("slReportForm");
        var statusEl = document.getElementById("slReportStatus");
        var submitBtn = document.getElementById("slReportSubmit");
        var closeBtn = document.getElementById("slReportClose");
        var cancelBtn = document.getElementById("slReportCancel");

        function setStatus(type, msg) {
            statusEl.className = "sl-report-status show " + type;
            statusEl.textContent = msg;
        }

        function clearStatus() {
            statusEl.className = "sl-report-status";
            statusEl.textContent = "";
        }

        function openModal() {
            clearStatus();
            backdrop.classList.add("open");
            var msgInput = document.getElementById("slReportMessage");
            setTimeout(function () { msgInput.focus(); }, 60);
        }

        function closeModal() {
            backdrop.classList.remove("open");
        }

        fab.addEventListener("click", openModal);
        closeBtn.addEventListener("click", closeModal);
        cancelBtn.addEventListener("click", closeModal);
        backdrop.addEventListener("click", function (e) {
            if (e.target === backdrop) closeModal();
        });
        document.addEventListener("keydown", function (e) {
            if (e.key === "Escape" && backdrop.classList.contains("open")) {
                closeModal();
            }
        });

        form.addEventListener("submit", async function (e) {
            e.preventDefault();
            clearStatus();

            var category = document.getElementById("slReportCategory").value;
            var message = document.getElementById("slReportMessage").value.trim();
            var contact = document.getElementById("slReportContact").value.trim();
            var honeypot = document.getElementById("slReportWebsite").value;

            if (honeypot) {
                setStatus("success", "Cảm ơn bạn đã gửi báo cáo!");
                form.reset();
                return;
            }

            if (message.length < 5) {
                setStatus("error", "Vui lòng mô tả lỗi chi tiết hơn (tối thiểu 5 ký tự).");
                return;
            }

            var lastTs = Number(localStorage.getItem(COOLDOWN_KEY) || 0);
            var elapsed = Date.now() - lastTs;
            if (elapsed < REPORT_CONFIG.cooldownMs) {
                var waitSec = Math.ceil((REPORT_CONFIG.cooldownMs - elapsed) / 1000);
                setStatus("error", "Bạn vừa gửi báo cáo rồi. Vui lòng đợi " + waitSec + " giây nữa rồi thử lại.");
                return;
            }

            if (isPlaceholderEndpoint()) {
                setStatus(
                    "info",
                    "Chưa cấu hình URL Cloudflare Worker. Hãy mở file assets/js/report-widget.js và thay REPORT_CONFIG.endpoint theo hướng dẫn trong thư mục worker/."
                );
                return;
            }

            var payload = {
                labId: info.labId,
                labFile: info.labFile,
                labTitle: info.labTitle,
                pageUrl: info.pageUrl,
                experiment: info.labTitle || info.labId || info.labFile || info.pageUrl || "(không rõ thí nghiệm)",
                experiment_slug: info.labId || info.labFile || "",
                name: contact || "Ẩn danh",
                contact: contact || "Ẩn danh",
                category: category,
                message: message,
                description: message,
                userAgent: navigator.userAgent,
                screen: window.screen ? (window.screen.width + "x" + window.screen.height) : "unknown",
                timestamp: new Date().toISOString()
            };

            submitBtn.disabled = true;
            submitBtn.textContent = "Đang gửi...";
            setStatus("info", "Đang gửi báo cáo tới máy chủ trung gian...");

            try {
                var res = await fetch("https://study-lab-report.luansama2k13.workers.dev", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(payload)
                });
                var data = {};
                try { data = await res.json(); } catch (_) {}

                if (!res.ok) {
                    throw new Error(data.error || ("Máy chủ trả về mã lỗi " + res.status));
                }

                localStorage.setItem(COOLDOWN_KEY, String(Date.now()));
                setStatus("success", "✅ Đã gửi báo cáo thành công! Cảm ơn bạn đã đóng góp cho Study Lab.");
                form.reset();
                setTimeout(closeModal, 1800);
            } catch (err) {
               console.error("REPORT_ERR:", err && err.stack ? err.stack : err);
               var msg = err && err.message ? err.message : "Lỗi kết nối mạng.";
               setStatus("error", "❌ Gửi chưa thành công: " + msg);
               return null;
            } finally {
                submitBtn.disabled = false;
                submitBtn.textContent = "Gửi báo cáo";
            }
        });
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", createWidget);
    } else {
        createWidget();
    }
})();
