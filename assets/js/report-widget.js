/* Study Lab - Widget báo cáo lỗi (GitHub Pages)
   Gửi POST JSON tới Cloudflare Worker trung gian, không để lộ secret ở client. */
(function () {
    'use strict';

    var REPORT_CONFIG = {
        // URL đầy đủ của Worker, gồm https:// và đường dẫn /report
        endpoint: "https://study-lab-report.luansama2k13.workers.dev/report",
        cooldownMs: 30000
    };
    var COOLDOWN_KEY = "studylab_last_report_ts";

    // localStorage có thể bị chặn (chế độ riêng tư, cài đặt trình duyệt)
    function readLastSent() {
        try { return Number(localStorage.getItem(COOLDOWN_KEY) || 0); } catch (_) { return 0; }
    }
    function saveLastSent() {
        try { localStorage.setItem(COOLDOWN_KEY, String(Date.now())); } catch (_) {}
    }

    function getExperimentInfo() {
        var file = (window.location.pathname || "").split("/").pop() || "index.html";
        return {
            labId: file.replace(/\.html$/i, ""),
            labFile: file,
            labTitle: (document.title || file).replace(/\s+/g, " ").trim(),
            pageUrl: window.location.href
        };
    }

    function createWidget() {
        if (document.getElementById("slReportFab")) return;
        var info = getExperimentInfo();
        function $(id) { return document.getElementById(id); }

        var fab = document.createElement("button");
        fab.type = "button";
        fab.id = "slReportFab";
        fab.className = "sl-report-fab";
        fab.textContent = "Báo cáo lỗi";

        var backdrop = document.createElement("div");
        backdrop.id = "slReportBackdrop";
        backdrop.className = "sl-report-backdrop";
        backdrop.innerHTML = [
            '<div class="sl-report-modal" role="dialog" aria-modal="true" aria-labelledby="slReportTitle">',
            '  <div class="sl-report-header">',
            '    <div>',
            '      <h2 id="slReportTitle" class="sl-report-title">Báo cáo lỗi thí nghiệm</h2>',
            '      <p class="sl-report-subtitle">Báo cáo được gửi tới quản trị viên Study Lab.</p>',
            '    </div>',
            '    <button type="button" class="sl-report-close" id="slReportClose" aria-label="Đóng">&times;</button>',
            '  </div>',
            '  <div class="sl-report-meta">',
            '    <div><strong>Thí nghiệm:</strong> <span id="slReportLabName"></span></div>',
            '    <div><strong>Mã:</strong> <code id="slReportLabId"></code></div>',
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
            '      <input id="slReportContact" type="text" class="sl-report-input" maxlength="80" placeholder="Ví dụ: Minh 8A hoặc email/Zalo nếu muốn phản hồi">',
            '    </div>',
            '    <div class="sl-report-hp" aria-hidden="true">',
            '      <label for="slReportWebsite">Website</label>',
            '      <input id="slReportWebsite" type="text" tabindex="-1" autocomplete="off">',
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
        $("slReportLabName").textContent = info.labTitle;
        $("slReportLabId").textContent = info.labId;

        var form = $("slReportForm");
        var statusEl = $("slReportStatus");
        var submitBtn = $("slReportSubmit");
        var closeTimer;

        function setStatus(type, msg) {
            statusEl.className = "sl-report-status show " + type;
            statusEl.textContent = msg;
        }
        function clearStatus() {
            statusEl.className = "sl-report-status";
            statusEl.textContent = "";
        }
        function openModal() {
            clearTimeout(closeTimer);
            clearStatus();
            backdrop.classList.add("open");
            setTimeout(function () { $("slReportMessage").focus(); }, 60);
        }
        function closeModal() {
            backdrop.classList.remove("open");
            fab.focus();
        }

        fab.addEventListener("click", openModal);
        $("slReportClose").addEventListener("click", closeModal);
        $("slReportCancel").addEventListener("click", closeModal);
        backdrop.addEventListener("click", function (e) { if (e.target === backdrop) closeModal(); });
        document.addEventListener("keydown", function (e) {
            if (e.key === "Escape" && backdrop.classList.contains("open")) closeModal();
        });

        form.addEventListener("submit", async function (e) {
            e.preventDefault();
            clearStatus();

            var category = $("slReportCategory").value;
            var message = $("slReportMessage").value.trim();
            var contact = $("slReportContact").value.trim();

            if ($("slReportWebsite").value) {
                setStatus("success", "Cảm ơn bạn đã gửi báo cáo!");
                form.reset();
                return;
            }
            if (message.length < 5) {
                setStatus("error", "Vui lòng mô tả lỗi chi tiết hơn (tối thiểu 5 ký tự).");
                return;
            }
            var elapsed = Date.now() - readLastSent();
            if (elapsed < REPORT_CONFIG.cooldownMs) {
                setStatus("error", "Bạn vừa gửi báo cáo. Vui lòng đợi " + Math.ceil((REPORT_CONFIG.cooldownMs - elapsed) / 1000) + " giây rồi thử lại.");
                return;
            }

            var payload = {
                labId: info.labId,
                labFile: info.labFile,
                labTitle: info.labTitle,
                pageUrl: info.pageUrl,
                experiment: info.labTitle || info.labId,
                experiment_slug: info.labId,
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
                var res = await fetch(REPORT_CONFIG.endpoint, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(payload)
                });
                var data = {};
                try { data = await res.json(); } catch (_) {}
                if (!res.ok) throw new Error(data.error || ("Máy chủ trả về mã lỗi " + res.status));

                saveLastSent();
                setStatus("success", "Đã gửi báo cáo. Cảm ơn bạn đã góp ý cho Study Lab.");
                form.reset();
                closeTimer = setTimeout(closeModal, 1800);
            } catch (err) {
                console.error("REPORT_ERR:", err);
                setStatus("error", "Gửi chưa thành công: " + ((err && err.message) || "lỗi kết nối mạng."));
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
