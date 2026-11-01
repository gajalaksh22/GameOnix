// Shared helpers used by both pages: icons, HTML escaping, game artwork and robot mascots.

const ICONS = {
  home: '<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/>',
  sparkle: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 15l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7z"/>',
  gamepad: '<rect x="2" y="7" width="20" height="11" rx="5"/><path d="M7 10v4M5 12h4"/><circle cx="16" cy="11" r=".8"/><circle cx="18.5" cy="13.5" r=".8"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  bot: '<rect x="4" y="8" width="16" height="11" rx="3"/><path d="M12 8V5M9 13v1.5M15 13v1.5"/><circle cx="12" cy="4" r="1"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.5-4 3-6 6.5-6s6 2 6.5 6"/><path d="M16 5a3.2 3.2 0 010 6M18 14c2 .6 3.3 2.5 3.5 6"/>',
  chart: '<path d="M5 20v-8M11 20V5M17 20v-5M3 20h18"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/>',
  bell: '<path d="M6 16v-5a6 6 0 0112 0v5l2 2H4z"/><path d="M10 21h4"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  play: '<path d="M7 4l13 8-13 8z"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/>',
  dots: '<circle cx="5" cy="12" r="1.6" fill="currentColor"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/><circle cx="19" cy="12" r="1.6" fill="currentColor"/>',
  crown: '<path d="M3 8l4 4 5-7 5 7 4-4-2 11H5z"/>',
  bolt: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
  chev: '<path d="M9 6l6 6-6 6"/>',
  chevd: '<path d="M6 9l6 6 6-6"/>',
  check: '<path d="M5 12l5 5 9-10"/>',
  back: '<path d="M15 6l-6 6 6 6"/>',
  download: '<path d="M12 4v11M7 11l5 5 5-5M4 20h16"/>',
  expand: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
  cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  db: '<ellipse cx="12" cy="6" rx="8" ry="3"/><path d="M4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
  archive: '<rect x="3" y="4" width="18" height="5" rx="1"/><path d="M5 9v11h14V9M10 13h4"/>',
  restore: '<path d="M4 12a8 8 0 108-8M4 4v5h5"/>',
  eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-5 4-7 8-7s7 2 8 7"/>',
  logout: '<path d="M9 4H5v16h4M16 8l4 4-4 4M20 12H9"/>',
  flow: '<rect x="3" y="3" width="6" height="6" rx="1.5"/><rect x="15" y="15" width="6" height="6" rx="1.5"/><path d="M9 6h4a2 2 0 012 2v7"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  refresh: '<path d="M20 11a8 8 0 10-2.3 5.7M20 4v7h-7"/>',
};
function ic(name, size = 20) {
  return `<svg class="ic" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ''}</svg>`;
}

function esc(v) {
  return String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

const STARS = [[20,20],[60,50],[110,18],[150,70],[200,30],[250,60],[290,22],[40,120],[95,95],[180,130],[230,105],[300,140],[130,150],[270,170],[70,165]];

// Small illustrated scene for each game style (pure SVG, no image files)
function art(style) {
  const wrap = (inner) => `<svg viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice" role="img" aria-label="${esc(style)} artwork">${inner}</svg>`;
  switch (style) {
    case 'Platformer':
      return wrap(`<defs><linearGradient id="a-pf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4aa8ff"/><stop offset="1" stop-color="#c6ecff"/></linearGradient></defs>
        <rect width="320" height="180" fill="url(#a-pf)"/>
        <g fill="#fff" opacity=".95"><ellipse cx="60" cy="40" rx="28" ry="11"/><ellipse cx="82" cy="34" rx="20" ry="10"/><ellipse cx="250" cy="28" rx="26" ry="10"/></g>
        <path d="M0 150 Q60 110 120 140 T240 135 T320 140 V180 H0z" fill="#3f9c4a"/>
        <g fill="#2a7a37"><circle cx="40" cy="128" r="17"/><circle cx="270" cy="124" r="19"/></g><g fill="#6b4423"><rect x="38" y="138" width="5" height="16"/><rect x="268" y="136" width="5" height="18"/></g>
        <rect x="170" y="96" width="110" height="14" rx="3" fill="#8a5a2b"/><rect x="170" y="92" width="110" height="9" rx="4" fill="#52b947"/>
        <g fill="#ffc933" stroke="#e29b00" stroke-width="2"><circle cx="195" cy="76" r="8"/><circle cx="225" cy="70" r="8"/><circle cx="255" cy="76" r="8"/></g>
        <g><rect x="92" y="100" width="22" height="26" rx="5" fill="#e0453a"/><circle cx="103" cy="92" r="11" fill="#f5c79c"/><rect x="92" y="82" width="22" height="7" rx="3" fill="#e0453a"/><rect x="94" y="124" width="8" height="12" rx="3" fill="#2b4aa8"/><rect x="104" y="124" width="8" height="12" rx="3" fill="#2b4aa8"/></g>`);
    case 'Top Down':
      return wrap(`<rect width="320" height="180" fill="#3b8f3f"/>
        <g fill="#47a24b" opacity=".6"><rect x="0" y="0" width="40" height="40"/><rect x="80" y="0" width="40" height="40"/><rect x="160" y="0" width="40" height="40"/><rect x="240" y="0" width="40" height="40"/><rect x="40" y="40" width="40" height="40"/><rect x="120" y="40" width="40" height="40"/><rect x="200" y="40" width="40" height="40"/><rect x="280" y="40" width="40" height="40"/></g>
        <g fill="#1d5c2b"><circle cx="30" cy="30" r="26"/><circle cx="85" cy="150" r="30"/><circle cx="270" cy="40" r="28"/><circle cx="290" cy="150" r="24"/><circle cx="150" cy="20" r="22"/><circle cx="20" cy="110" r="22"/></g>
        <g fill="#2b7a3a"><circle cx="36" cy="26" r="14"/><circle cx="92" cy="144" r="16"/><circle cx="276" cy="36" r="15"/></g>
        <rect x="190" y="100" width="40" height="28" rx="4" fill="#8a5a2b"/><rect x="190" y="100" width="40" height="10" rx="4" fill="#b07a3c"/><rect x="206" y="108" width="8" height="8" fill="#ffd34d"/>
        <circle cx="140" cy="100" r="11" fill="#f5c79c"/><rect x="129" y="108" width="22" height="22" rx="6" fill="#2f6fd0"/><rect x="129" y="88" width="22" height="8" rx="4" fill="#7a3b17"/>`);
    case 'Maze':
      return wrap(`<defs><linearGradient id="a-mz" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1b1565"/><stop offset="1" stop-color="#0c0a33"/></linearGradient></defs>
        <rect width="320" height="180" fill="url(#a-mz)"/>
        <g stroke="#6a55f0" stroke-width="9" stroke-linecap="round" fill="none"><path d="M20 20H300V160H20V20"/><path d="M70 20V110H130"/><path d="M130 60H200V110"/><path d="M200 60H250V130"/><path d="M70 160V135"/><path d="M180 160V130H130"/></g>
        <g stroke="#9b8cff" stroke-width="2" fill="none" opacity=".6"><path d="M20 20H300V160H20V20"/></g>
        <circle cx="100" cy="85" r="46" fill="#ffb347" opacity=".14"/><circle cx="100" cy="85" r="24" fill="#ffb347" opacity=".18"/>
        <circle cx="100" cy="85" r="9" fill="#f5c79c"/><rect x="92" y="92" width="16" height="16" rx="5" fill="#c0392b"/><circle cx="160" cy="132" r="5" fill="#ffd34d"/>`);
    case 'Space Shooter':
      return wrap(`<rect width="320" height="180" fill="#070824"/>
        <g fill="#fff">${STARS.map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${i % 3 ? 1 : 1.8}" opacity="${0.5 + (i % 4) * 0.12}"/>`).join('')}</g>
        <g fill="#6b6f87"><circle cx="48" cy="52" r="20"/><circle cx="272" cy="130" r="26"/><circle cx="230" cy="40" r="12"/></g><g fill="#51546b"><circle cx="42" cy="46" r="6"/><circle cx="266" cy="124" r="8"/></g>
        <path d="M150 128 L132 160 L150 150 L168 160z" fill="#ff8a2a"/><path d="M150 132 L140 156 L150 148 L160 156z" fill="#ffd34d"/>
        <path d="M150 40 L172 128 L150 118 L128 128z" fill="#dfe8ff"/><path d="M150 40 L162 100 L150 94 L138 100z" fill="#5aa2ff"/><circle cx="150" cy="80" r="8" fill="#12346e"/>
        <path d="M128 128 L108 140 L130 112z M172 128 L192 140 L170 112z" fill="#4a7bff"/><rect x="148" y="14" width="4" height="16" rx="2" fill="#35e0ff"/>`);
    case 'Racing':
      return wrap(`<defs><linearGradient id="a-rc" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7a3cff"/><stop offset=".55" stop-color="#ff7a59"/><stop offset="1" stop-color="#ffc46b"/></linearGradient></defs>
        <rect width="320" height="180" fill="url(#a-rc)"/><circle cx="220" cy="78" r="26" fill="#ffe3a1" opacity=".85"/>
        <path d="M0 96 L70 80 L130 92 L200 70 L260 88 L320 76 V110 H0z" fill="#2a1450" opacity=".6"/>
        <path d="M120 100 H200 L320 180 H0z" fill="#2b2d42"/><g fill="#f2f2f2"><path d="M158 104 h4 l2 10 h-8z"/><path d="M155 124 h10 l3 18 h-16z"/><path d="M150 152 h20 l5 28 h-30z"/></g>
        <rect x="124" y="128" width="72" height="28" rx="10" fill="#e5322d"/><path d="M136 128 L146 114 H174 L184 128z" fill="#c42621"/><path d="M146 126 L151 117 H169 L174 126z" fill="#9bd4ff"/>
        <circle cx="140" cy="156" r="9" fill="#14141c"/><circle cx="180" cy="156" r="9" fill="#14141c"/><rect x="128" y="138" width="10" height="5" rx="2" fill="#ffe7a8"/><rect x="182" y="138" width="10" height="5" rx="2" fill="#ffe7a8"/>`);
    case 'Flappy Bird':
      return wrap(`<defs><linearGradient id="a-fb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#37b9ff"/><stop offset="1" stop-color="#b8ecff"/></linearGradient></defs>
        <rect width="320" height="180" fill="url(#a-fb)"/><g fill="#fff" opacity=".9"><ellipse cx="70" cy="110" rx="34" ry="12"/><ellipse cx="260" cy="60" rx="30" ry="11"/></g>
        <g fill="#4cc63a" stroke="#2b8a22" stroke-width="3"><rect x="40" y="0" width="38" height="62"/><rect x="34" y="52" width="50" height="16" rx="3"/><rect x="40" y="118" width="38" height="62"/><rect x="34" y="112" width="50" height="16" rx="3"/>
        <rect x="240" y="0" width="38" height="40"/><rect x="234" y="30" width="50" height="16" rx="3"/><rect x="240" y="100" width="38" height="80"/><rect x="234" y="94" width="50" height="16" rx="3"/></g>
        <circle cx="160" cy="84" r="17" fill="#ffd43b" stroke="#d99a00" stroke-width="2"/><ellipse cx="156" cy="92" rx="10" ry="6" fill="#ffb300"/><circle cx="166" cy="78" r="5" fill="#fff"/><circle cx="168" cy="78" r="2.4" fill="#111"/><path d="M175 85 L190 89 L175 93z" fill="#ff7a1a"/>`);
    case 'Collection':
      return wrap(`<defs><linearGradient id="a-cl" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7c3aed"/><stop offset="1" stop-color="#2563eb"/></linearGradient></defs>
        <rect width="320" height="180" fill="url(#a-cl)"/>
        <g fill="#ffd43b" stroke="#e29b00" stroke-width="3"><circle cx="160" cy="88" r="34"/><circle cx="70" cy="50" r="16"/><circle cx="256" cy="130" r="18"/><circle cx="250" cy="45" r="12"/><circle cx="64" cy="138" r="13"/></g>
        <path d="M160 70 l6 13 14 2-10 10 3 14-13-7-13 7 3-14-10-10 14-2z" fill="#fff3b0"/>`);
    default:
      return wrap(`<defs><linearGradient id="a-cu" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#312e81"/><stop offset="1" stop-color="#1e3a8a"/></linearGradient></defs>
        <rect width="320" height="180" fill="url(#a-cu)"/><g fill="#fff" opacity=".6">${STARS.slice(0, 9).map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.4"/>`).join('')}</g>
        <g transform="translate(110 56)" fill="none" stroke="#c7d2fe" stroke-width="5" stroke-linecap="round"><rect width="100" height="62" rx="26"/><path d="M28 21v20M18 31h20"/><circle cx="70" cy="26" r="3" fill="#c7d2fe"/><circle cx="80" cy="38" r="3" fill="#c7d2fe"/></g>`);
  }
}

// Friendly robot mascot. color: purple | blue | green | orange | white
function robot(color = 'blue', cls = '') {
  const C = {
    purple: ['#c4a6ff', '#8b5cf6', '#e0d2ff', '#d8b4fe'],
    blue: ['#8ec5ff', '#3b82f6', '#d6eaff', '#60d5ff'],
    green: ['#7cf0a8', '#22c55e', '#d3fbe3', '#4ade80'],
    orange: ['#ffcf7a', '#f59e0b', '#ffe9c2', '#ffb454'],
    white: ['#e8f1ff', '#9db8ff', '#ffffff', '#4fd1ff'],
  }[color] || [];
  const [a, b, c, eye] = C;
  return `<svg class="robot ${cls}" viewBox="0 0 120 130" role="img" aria-label="${color} robot" style="--glow:${eye}">
    <defs><linearGradient id="rb-${color}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c}"/><stop offset="1" stop-color="${a}"/></linearGradient></defs>
    <line x1="60" y1="10" x2="60" y2="24" stroke="${b}" stroke-width="3"/><circle cx="60" cy="8" r="5" fill="${eye}"/>
    <rect x="5" y="46" width="14" height="28" rx="7" fill="${b}"/><rect x="101" y="46" width="14" height="28" rx="7" fill="${b}"/>
    <rect x="16" y="22" width="88" height="68" rx="28" fill="url(#rb-${color})"/>
    <rect x="26" y="36" width="68" height="40" rx="19" fill="#0a1030"/>
    <ellipse cx="46" cy="56" rx="7" ry="9" fill="${eye}"/><ellipse cx="74" cy="56" rx="7" ry="9" fill="${eye}"/>
    <ellipse cx="44" cy="52" rx="2.4" ry="3" fill="#fff" opacity=".8"/><ellipse cx="72" cy="52" rx="2.4" ry="3" fill="#fff" opacity=".8"/>
    <rect x="34" y="94" width="52" height="30" rx="13" fill="url(#rb-${color})"/><circle cx="60" cy="109" r="5" fill="${b}"/>
    <circle cx="26" cy="104" r="9" fill="${a}"/><circle cx="94" cy="104" r="9" fill="${a}"/>
  </svg>`;
}

function logoHTML() {
  return '<span class="logo">Game<i>Onix</i></span>';
}
