/**
 * Study Lab - Floating Report Button & Modal
 * Tự động gắn nút + modal báo cáo lỗi mà không can thiệp vào mã mô phỏng/canvas.
 * Hỗ trợ gửi POST JSON tới window.STUDY_LAB_REPORT_ENDPOINT và nút Sao chép JSON dự phòng.
 */
(function () {
  if (!window.location.pathname.includes('/experiments/')) return;
  if (document.getElementById('sl-report-fab')) return;

  function getPageInfo() {
    var title = (document.title || 'Study Lab').replace(/\s*\|\s*Study Lab\s*$/i, '').trim();
    var h1 = document.querySelector('h1');
    var pageName = h1 && h1.textContent.trim() ? h1.textContent.trim() : title;
    return {
      title: document.title || '',
      experimentName: pageName,
      url: window.location.href,
      path: window.location.pathname,
      viewport: window.innerWidth + 'x' + window.innerHeight,
      screen: window.screen ? window.screen.width + 'x' + window.screen.height : '',
      userAgent: navigator.userAgent || '',
      timestamp: new Date().toISOString()
    };
  }

  function createElements() {
    var fab = document.createElement('button');
    fab.type = 'button';
    fab.id = 'sl-report-fab';
    fab.className = 'sl-report-fab';
    fab.setAttribute('aria-label', 'Báo cáo lỗi hoặc góp ý');
    fab.innerHTML =
      '<svg viewBox="0 0 24 24" fill="none" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"></path>' +
      '<line x1="4" y1="22" x2="4" y2="15"></line>' +
      '</svg>' +
      '<span>Báo cáo</span>';

    var backdrop = document.createElement('div');
    backdrop.id = 'sl-report-backdrop';
    backdrop.className = 'sl-report-backdrop';
    backdrop.setAttribute('role', 'dialog');
    backdrop.setAttribute('aria-modal', 'true');
    backdrop.setAttribute('aria-labelledby', 'sl-report-modal-title');

    backdrop.innerHTML =
      '<div class="sl-report-modal">' +
        '<div class="sl-report-header">' +
          '<h2 id="sl-report-modal-title">Báo cáo lỗi / Góp ý</h2>' +
          '<button type="button" class="sl-report-close" id="sl-report-close" aria-label="Đóng">&times;</button>' +
        '</div>' +
        '<form id="sl-report-form" novalidate>' +
          '<div class="sl-report-body">' +
            '<div class="sl-report-meta" id="sl-report-meta"></div>' +
            '<div class="sl-report-field">' +
              '<label for="sl-report-type">Loại báo cáo</label>' +
              '<select id="sl-report-type" name="type">' +
                '<option value="bug">Lỗi hiển thị / Mô phỏng không chạy</option>' +
                '<option value="content">Sai kiến thức / Nội dung bài học</option>' +
                '<option value="ui">Khó thao tác trên điện thoại / máy tính</option>' +
                '<option value="idea">Góp ý cải thiện tính năng</option>' +
              '</select>' +
            '</div>' +
            '<div class="sl-report-field">' +
              '<label for="sl-report-desc">Mô tả chi tiết <span style="color:#dc2626">*</span></label>' +
              '<textarea id="sl-report-desc" name="description" required placeholder="Bạn gặp lỗi ở bước nào, hoặc muốn góp ý điều gì?"></textarea>' +
            '</div>' +
            '<div class="sl-report-field">' +
              '<label for="sl-report-contact">Tên hoặc liên hệ (không bắt buộc)</label>' +
              '<input id="sl-report-contact" name="contact" type="text" placeholder="Ví dụ: Học sinh lớp 8A / email">' +
            '</div>' +
            '<div class="sl-report-status" id="sl-report-status" role="status" aria-live="polite"></div>' +
          '</div>' +
          '<div class="sl-report-actions">' +
            '<button type="button" class="sl-report-btn sl-report-btn-secondary" id="sl-report-copy">Sao chép JSON</button>' +
            '<button type="submit" class="sl-report-btn sl-report-btn-primary" id="sl-report-submit">Gửi báo cáo</button>' +
          '</div>' +
        '</form>' +
      '</div>';

    document.body.appendChild(fab);
    document.body.appendChild(backdrop);

    var closeBtn = document.getElementById('sl-report-close');
    var form = document.getElementById('sl-report-form');
    var metaBox = document.getElementById('sl-report-meta');
    var typeInput = document.getElementById('sl-report-type');
    var descInput = document.getElementById('sl-report-desc');
    var contactInput = document.getElementById('sl-report-contact');
    var statusBox = document.getElementById('sl-report-status');
    var copyBtn = document.getElementById('sl-report-copy');
    var submitBtn = document.getElementById('sl-report-submit');

    function setStatus(message, kind) {
      statusBox.textContent = message;
      statusBox.className = 'sl-report-status is-visible is-' + kind;
    }

    function clearStatus() {
      statusBox.textContent = '';
      statusBox.className = 'sl-report-status';
    }

    function buildPayload() {
      var info = getPageInfo();
      return {
        type: typeInput.value,
        description: descInput.value.trim(),
        contact: contactInput.value.trim(),
        experimentName: info.experimentName,
        title: info.title,
        url: info.url,
        path: info.path,
        viewport: info.viewport,
        screen: info.screen,
        userAgent: info.userAgent,
        timestamp: info.timestamp
      };
    }

    function openModal() {
      var info = getPageInfo();
      metaBox.innerHTML =
        '<strong>Trang:</strong> ' + info.experimentName.replace(/</g, '&lt;').replace(/>/g, '&gt;') + '<br>' +
        '<strong>Khung hình:</strong> ' + info.viewport;
      clearStatus();
      backdrop.classList.add('is-open');
      setTimeout(function () { descInput.focus(); }, 50);
    }

    function closeModal() {
      backdrop.classList.remove('is-open');
      fab.focus();
    }

    fab.addEventListener('click', openModal);
    closeBtn.addEventListener('click', closeModal);
    backdrop.addEventListener('click', function (e) {
      if (e.target === backdrop) closeModal();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && backdrop.classList.contains('is-open')) {
        closeModal();
      }
    });

    copyBtn.addEventListener('click', function () {
      var payload = buildPayload();
      var jsonStr = JSON.stringify(payload, null, 2);
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(jsonStr).then(function () {
          setStatus('Đã sao chép dữ liệu báo cáo (JSON) vào bộ nhớ tạm.', 'success');
        }).catch(function () {
          fallbackCopy(jsonStr);
        });
      } else {
        fallbackCopy(jsonStr);
      }
    });

    function fallbackCopy(text) {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
        setStatus('Đã sao chép dữ liệu báo cáo (JSON) vào bộ nhớ tạm.', 'success');
      } catch (err) {
        setStatus('Không thể sao chép tự động. Vui lòng thử lại.', 'error');
      }
      document.body.removeChild(ta);
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var payload = buildPayload();
      if (!payload.description) {
        setStatus('Vui lòng nhập mô tả chi tiết trước khi gửi.', 'error');
        descInput.focus();
        return;
      }

      var endpoint = window.STUDY_LAB_REPORT_ENDPOINT;
      if (!endpoint || typeof endpoint !== 'string' || !endpoint.trim()) {
        setStatus(
          'Chưa cấu hình endpoint gửi báo cáo (window.STUDY_LAB_REPORT_ENDPOINT). Bạn hãy bấm "Sao chép JSON" để gửi thủ công.',
          'info'
        );
        return;
      }

      submitBtn.disabled = true;
      submitBtn.textContent = 'Đang gửi...';
      clearStatus();

      fetch(endpoint.trim(), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      })
        .then(function (res) {
          if (!res.ok) throw new Error('HTTP ' + res.status);
          setStatus('Cảm ơn bạn! Báo cáo đã được gửi thành công.', 'success');
          descInput.value = '';
          contactInput.value = '';
        })
        .catch(function (err) {
          setStatus(
            'Gửi báo cáo thất bại (' + err.message + '). Bạn có thể bấm "Sao chép JSON" làm phương án dự phòng.',
            'error'
          );
        })
        .finally(function () {
          submitBtn.disabled = false;
          submitBtn.textContent = 'Gửi báo cáo';
        });
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', createElements);
  } else {
    createElements();
  }
})();
