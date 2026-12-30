(() => {
  const experiments = window.STUDY_LAB_EXPERIMENTS || [];
  const state = { subject: 'all', grade: 'all', query: '' };
  const list = document.getElementById('experiment-list-items');
  const empty = document.getElementById('empty-state');
  const search = document.getElementById('search-input');
  const caption = document.getElementById('list-caption');

  function normalize(value) {
    return String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
  }

  function filteredExperiments() {
    const q = normalize(state.query.trim());
    return experiments.filter(item => {
      const subjectMatch = state.subject === 'all' || item.subject === state.subject;
      const gradeMatch = state.grade === 'all' || String(item.grade) === state.grade;
      const searchable = normalize([item.title, item.subjectLabel, item.description, item.keywords, `lớp ${item.grade}`, `bài ${item.lesson}`].join(' '));
      return subjectMatch && gradeMatch && (!q || searchable.includes(q));
    });
  }

  const shortNames = { physics: 'Vật lí', chemistry: 'Hóa học', biology: 'Sinh học', technology: 'Công nghệ' };
  const clearButton = document.getElementById('clear-filters');

  function render() {
    const items = filteredExperiments();
    const filtered = state.subject !== 'all' || state.grade !== 'all' || state.query.trim() !== '';
    caption.textContent = filtered ? `Tìm thấy ${items.length} thí nghiệm` : `${items.length} thí nghiệm, xếp theo lớp và bài`;
    clearButton.hidden = !filtered;

    const grades = [...new Set(items.map(item => item.grade))].sort((a, b) => a - b);
    list.innerHTML = grades.map(grade => `
      <section class="grade-group">
        <h2>Lớp ${grade}</h2>
        <ul>${items.filter(item => item.grade === grade).sort((a, b) => a.lesson - b.lesson).map(item => `
          <li><a class="entry" href="${item.href}">
            <span class="lesson">Bài ${item.lesson}</span>
            <span><strong>${escapeHtml(item.title)}</strong><span class="desc">${escapeHtml(item.description)}</span></span>
            <span class="subject ${item.subject}">${shortNames[item.subject]}</span>
          </a></li>`).join('')}
        </ul>
      </section>`).join('');

    empty.hidden = items.length !== 0;
    list.hidden = items.length === 0;
  }

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, char => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[char]));
  }

  function setActive(group, attribute, value) {
    group.querySelectorAll('button').forEach(button => {
      const active = button.dataset[attribute] === value;
      button.setAttribute('aria-pressed', String(active));
    });
  }

  const subjectFilters = document.getElementById('subject-filters');
  subjectFilters.addEventListener('click', event => {
    const button = event.target.closest('button[data-subject]');
    if (!button) return;
    state.subject = button.dataset.subject;
    setActive(subjectFilters, 'subject', state.subject);
    render();
  });

  const gradeFilters = document.getElementById('grade-filters');
  gradeFilters.addEventListener('click', event => {
    const button = event.target.closest('button[data-grade]');
    if (!button) return;
    state.grade = button.dataset.grade;
    setActive(gradeFilters, 'grade', state.grade);
    render();
  });


  search.addEventListener('input', () => { state.query = search.value; render(); });

  function resetFilters() {
    state.subject = 'all'; state.grade = 'all'; state.query = '';
    search.value = '';
    setActive(subjectFilters, 'subject', 'all');
    setActive(gradeFilters, 'grade', 'all');
    render();
  }
  document.getElementById('clear-filters').addEventListener('click', resetFilters);
  document.getElementById('empty-reset').addEventListener('click', resetFilters);
  document.getElementById('year').textContent = new Date().getFullYear();
  render();
})();
