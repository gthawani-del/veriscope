// Keep the native file controls and their browser validation in the tab order.
export function setupLab() {
  const lab = document.getElementById('lab');
  lab.querySelector('.limits').id = 'snapshot-limits';
  for (const input of lab.querySelectorAll('input')) {
    const zone = input.parentElement;
    input.setAttribute('aria-describedby', 'snapshot-limits');
    const icon = document.createElement('span');
    icon.setAttribute('aria-hidden', 'true');
    icon.innerHTML = `<svg width="30" height="34" viewBox="0 0 30 34" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
      <path d="M5 2h12l9 9v18q0 3-3 3H6q-3 0-3-3V5q0-3 2-3ZM17 2v9h9"/>
      <path d="M12 15q-2 0-2 2v1q0 2-2 2 2 0 2 2v1q0 2 2 2m5-10q2 0 2 2v1q0 2 2 2-2 0-2 2v1q0 2-2 2"/>
    </svg>`;
    const name = document.createElement('span');
    name.setAttribute('aria-hidden', 'true');
    zone.prepend(icon);
    zone.append(name);
    function refresh() {
      const file = input.files[0];
      zone.classList.toggle('selected', !!file);
      name.textContent = file ? file.name : 'Choose JSON file';
    }
    input.addEventListener('change', refresh);
    refresh();
  }

  const out = lab.querySelector('pre');
  // Format only the known comparison envelope. Never interpret file content as HTML.
  new MutationObserver(() => {
    if (out.childElementCount) return;
    const text = out.textContent;
    out.classList.toggle('error', text.startsWith('Could not compare'));
    if (!text.startsWith('Earlier SHA-256')) return;
    const [earlier, later, total, ...changes] = text.split('\n\n');
    const summary = document.createElement('strong');
    summary.textContent = total;
    const hashes = document.createElement('span');
    hashes.className = 'hashes';
    hashes.textContent = earlier + '\n\n' + later;
    // Keep large comparisons readable as plain text without thousands of DOM nodes.
    const rows = changes.length > 250 ? [changes.join('\n')] : changes.map(changeRow);
    out.replaceChildren(summary, ...rows, hashes);
  }).observe(out, {childList: true});
}

function changeRow(raw) {
  const {field, before, after} = JSON.parse(raw);
  const row = document.createElement('span');
  row.className = 'diff';
  for (const [label, value] of [['Field',field], ['Earlier',before], ['Later',after]]) {
    const cell = document.createElement('span');
    const title = document.createElement('em');
    title.textContent = label;
    cell.append(title, value === undefined ? 'Not present' : JSON.stringify(value));
    row.append(cell);
  }
  return row;
}
