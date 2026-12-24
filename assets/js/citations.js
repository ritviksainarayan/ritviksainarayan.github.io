// All three metrics and the paper badges use the same verified website counts.
const CitationSummary = (() => {
  const format = value => value.toLocaleString('en-US');
  const isCount = value => Number.isSafeInteger(value) && value >= 0;

  function validDate(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(value)) return false;
    const day = new Date(value+'T00:00:00Z');
    return Number.isFinite(+day) && day.toISOString().slice(0,10) === value;
  }
  const valid = row => isCount(row?.count) && validDate(row.updated);

  function record(paper, feed) {
    const id = paper.arxiv.split('v')[0];
    const live = feed?.[id], saved = paper.citations;
    const row = valid(live) && (!valid(saved) || live.updated >= saved.updated) ? live : saved;
    if (!valid(row)) return null;
    const total = isCount(row.verifiedCount) ? Math.max(row.count, row.verifiedCount) : row.count;
    return {id, total, count:row.count, updated:row.updated, cluster:row.cluster};
  }

  function stats(records) {
    const distinct = new Map(records.filter(Boolean).map(r => [r.id, r]));
    const rows = [...distinct.values()].sort((a,b) => b.total - a.total);
    return {
      rows,
      total: rows.reduce((sum,r) => sum + r.total, 0),
      h: rows.filter((r,i) => r.total >= i+1).length,
      i10: rows.filter(r => r.total >= 10).length,
    };
  }

  function mount(header) {
    const box = document.createElement('div');
    box.className = 'citation-summary';
    box.setAttribute('role', 'group');
    box.setAttribute('aria-label', 'All-time citation metrics');
    box.innerHTML = `
      <span class="metric">Citations <strong></strong></span>
      <span class="metric">h-index <strong></strong></span>
      <span class="metric">i10-index <strong></strong></span>`;
    header.appendChild(box);
    const numbers = box.querySelectorAll('strong');

    return records => {
      const {rows, total, h, i10} = stats(records);
      box.hidden = !rows.length;
      [total, h, i10].forEach((n,i) => { numbers[i].textContent = format(n); });
    };
  }

  return {record, stats, mount};
})();
