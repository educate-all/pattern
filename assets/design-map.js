// Keep a readable minimum scale. Narrow screens can pan the diagram or read the transition list.
function renderDesignMap(id, design) {
  const { title, note, states, nodes, edges, race } = design;
  const colors = { '': '#93c5fd', '?': '#c4b5fd', '!': '#fdba74', '+': '#5eead4' };
  const points = {};
  const shapes = Object.entries(nodes).map(([key, value]) => {
    const kind = Object.hasOwn(colors, value[0]) ? value[0] : '';
    const [name, detail] = value.slice(kind.length).split('|');
    const x = 130 + 'ABC'.indexOf(key[0]) * 286;
    const y = 57 + (Number(key[1]) - 1) * 150;
    points[key] = { x, y, name, detail };
    const color = colors[kind];
    const outline = kind === '?'
      ? '<path d="M-94 0 -76 -34 H76 L94 0 76 34 H-76 Z"/>'
      : `<rect x="-94" y="-34" width="188" height="68" rx="${states ? 34 : 11}"/>`;
    return `<g transform="translate(${x} ${y})">
      <g stroke="${color}" stroke-width="1.6" fill="${color}" fill-opacity=".09">${outline}</g>
      <text fill="${color}" y="-5" font-size="16" font-weight="700">${escapeHtml(name)}</text>
      <text fill="#e2e8f0" y="17" font-size="14">${escapeHtml(detail)}</text>
    </g>`;
  });
  const descriptions = [];
  const links = edges.map(edge => {
    const [from, to, ...words] = edge.split(' ');
    const route = ['left', 'bottom'].includes(words.at(-1)) ? words.pop() : '';
    const label = escapeHtml(words.join(' '));
    const a = points[from], b = points[to];
    descriptions.push(`<li>${escapeHtml(a.name)} → ${escapeHtml(b.name)} (${label})</li>`);
    const dx = b.x - a.x, dy = b.y - a.y;
    const fraction = 1 / Math.max(Math.abs(dx) / 94, Math.abs(dy) / 34);
    let x = (a.x + b.x) / 2, y = (a.y + b.y) / 2;
    let path = `M${a.x + dx*fraction} ${a.y + dy*fraction} L${b.x - dx*fraction} ${b.y - dy*fraction}`;
    let transform = '';
    if (route === 'bottom') {
      y += 70;
      path = `M${a.x} ${a.y+34} V${y} H${b.x} V${b.y+34}`;
    } else if (route === 'left') {
      x = 13;
      path = `M${a.x-94} ${a.y} H${x} V${b.y} H${b.x-94}`;
      transform = `rotate(-90 ${x} ${y})`;
    } else if (!dy) {
      y -= 15;
    }
    return `<path d="${path}" stroke="#94a3b8" stroke-width="1.8" fill="none" marker-end="url(#arrow-${id})"/>
      <text transform="${transform}" x="${x}" y="${y+5}" font-size="14" font-weight="600" fill="#f8fafc"
        stroke="#0b1324" stroke-width="6" stroke-linejoin="round" paint-order="stroke">${label}</text>`;
  });
  const height = Math.max(...Object.values(points).map(p => p.y)) + (edges.some(e => e.endsWith(' bottom')) ? 92 : 57);
  return `<figure class="design-map">
    <figcaption>${escapeHtml(title)}</figcaption>
    <p>${escapeHtml(note)}</p>
    <div class="design-pan" tabindex="0" role="region" aria-label="Scrollable design diagram">
      <svg viewBox="0 0 832 ${height}" role="img" aria-label="${escapeHtml(title)}" text-anchor="middle">
        <defs><marker id="arrow-${id}" markerWidth="7" markerHeight="7" refX="7" refY="3.5" orient="auto">
          <path d="M0 0 L7 3.5 0 7Z" fill="#94a3b8"/></marker></defs>
        ${links.join('')}${shapes.join('')}
      </svg>
    </div>
    <details><summary>Read connections as text</summary><ul>${descriptions.join('')}</ul></details>
    ${race ? `<h4>Concurrent updates · both callers read version 4</h4>
      <dl>${race.map(([name, outcome]) => `<div><dt>${escapeHtml(name)}</dt><dd>${escapeHtml(outcome)}</dd></div>`).join('')}</dl>` : ''}
  </figure>`;
}
