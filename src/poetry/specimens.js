// Small colour proofs for the settings panel. Each uses a different motif
// so the choice remains legible even before the landscape has been drawn.
/** @param {string} d @param {string} fill */
const path = (d, fill, line = 'none', width = 0.65) =>
  `<path d="${d}" fill="${fill}" stroke="${line}" stroke-width="${width}"/>`;
/** @param {string} d @param {string} color @param {number} [size] */
const stroke = (d, color, size) => path(d, 'none', color, size);
/** @param {number} x @param {number} y @param {number} r @param {string} fill */
const dot = (x, y, r, fill) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
/** @type {Record<string,()=>string>} */
const motifs = {
  ink: () =>
    path('M0 38 11 16 15 21 21 7 25 11 27 9 35 34 46 29 54 44 77 54V64H0Z', '#1e2024', '#b8b7ad') +
    path('M0 23 7 18 13 33 18 28 26 42Q42 46 78 61V65H0Z', '#08090b', '#65656b') +
    stroke(
      'M19 14 20 23 17 35M21 19 23 33 21 37M25 13 28 26M45 33 43 38M12 37Q28 41 29 49T62 59M3 44Q19 44 31 54',
      '#bdbbb4',
    ) +
    dot(47, 16, 6, '#e6e2db'),
  xuan: () =>
    dot(45, 18, 6, '#c35238') +
    path('M0 30Q6 18 9 22T19 15Q24 10 34 26L41 23 48 30 56 29 80 35H0Z', '#9fa89e83') +
    path('M0 22Q14 31 16 28T26 30Q30 34 47 34L0 38Z', '#66797898') +
    stroke(
      'M-1 44Q6 43 14 22M5 44Q18 27 20 29M1 36Q9 13 16 13M0 22 5 14M21 49H59M12 52H44M36 55H66',
      '#514a42',
    ) +
    path('M24 43Q35 47 53 42L48 46 30 47Z M33 44 35 36 39 44Z', '#241f1b') +
    dot(35, 35, 1.6, '#241f1b') +
    stroke('M36 38 46 48', '#433f37', 1),
  celadon: () =>
    path('M-2 34C25 46 30 -1 54 -2H-2Z', '#6a9c9d') +
    path('M-1 45Q16 25 32 36T72 24L65 76H-2Z', '#56959b99') +
    stroke('M0 37C24 47 32 0 56 -2M10 58Q26 37 47 43T74 32', '#ffffeb', 1.4) +
    stroke(
      'M6 0 18 9 17 21 26 27 25 40 11 46 6 64M17 21 0 24M18 9 33 6 38 18 26 27M25 40 39 50 34 66M38 18 54 22 58 35 39 50M11 46 0 40M54 22 62 7',
      '#3a636595',
      0.6,
    ),
  dunhuang: () =>
    path('M0 60Q13 29 48 37 67 42 78 19V70H0Z', '#2f7770') +
    stroke('M-3 48C19 62 66 44 58 22S28 18 47 26M0 4C18 3 38 4 44 17', '#edca80', 1) +
    `<g transform="translate(27 29)">` +
    Array.from(
      { length: 8 },
      (_, n) =>
        `<g transform="rotate(${45 * n})">` +
        path('M0 -4Q-8 -10 0 -19Q8 -10 0 -4Z', n % 2 ? '#913723' : '#155552', '#eec879', 1) +
        dot(0, -12, 1.25, '#e0a85f') +
        dot(0, -22, 1.1, '#f3db99') +
        '</g>',
    ).join('') +
    dot(0, 0, 5, '#922e1a') +
    dot(0, 0, 3.1, '#ffe19d') +
    '</g>',
  qinglv: () =>
    path(
      'M-2 35 11 24 18 27 23 15 27 17 32 5 37 13 40 11 47 31 51 26 58 30 74 20V67H0Z',
      '#16568a',
      '#80b2ad',
    ) +
    path('M0 26 8 22 14 8 23 32 27 28 35 39 45 32 52 36 72 29V64H0Z', '#147967', '#edca87', 1) +
    path('M0 21 8 35 11 29 22 41 27 40 33 48 47 47 60 41 78 46V64H0Z', '#092f33', '#afbf87') +
    stroke(
      'M32 8 29 17 32 29M40 15 42 25M13 15 10 22 12 24M15 18 17 27 16 32M4 38 18 50M20 54Q38 60 51 53T70 51',
      '#b9d8bf',
    ),
  indigo: () =>
    dot(35, 16, 8, '#dae6eb') +
    path('M0 16 10 28 18 25 29 34 44 31 57 36 63 33 84 47H0Z', '#142638') +
    path('M0 28Q19 43 39 39T80 49V64H0Z', '#080f20') +
    stroke('M8 43H22M15 40H37M23 59H51M30 56H53M8 32H45M41 36H62', '#98b2c3') +
    stroke('M14 49Q31 53 41 48M21 50V42L16 48M21 43 32 45M20 52H36', '#acc7dc') +
    dot(32, 46, 4, '#ee79254a') +
    dot(32, 46, 1.7, '#ffbc5d') +
    stroke('M30 54H35M31 56H34', '#ffb367', 1),
  lacquer: () =>
    path('M-2 42Q10 36 25 46T49 45L75 36 84 65H0Z', '#120911', '#f6b349') +
    stroke('M3 30Q12 28 16 30T42 28Q50 24 43 21T39 24M1 52Q11 46 25 52T68 51M11 56Q23 54 30 57', '#e5b460') +
    stroke(
      'M29 8V12Q25 20 16 19Q27 23 42 19Q34 20 29 12M22 21V29M36 21V29M26 22V28M32 22V28M19 29H39M23 28Q20 32 11 31Q24 36 47 31Q38 32 35 28M19 33V43M24 33V43M34 33V43M38 33V43M16 44H42',
      '#ffd682',
      0.95,
    ) +
    dot(50, 13, 3.3, '#ffd273'),
  dusk: () =>
    path('M0 36 10 26 22 30 35 20 49 29 66 25 82 35V64H0Z', '#d4e1ec', '#90a9be', 0.7) +
    path('M0 44Q19 38 38 44T82 42V64H0Z', '#e8f0f7', '#7b95ab', 0.65) +
    stroke('M10 51H36M22 55H56M38 58H64', '#6d889f', 0.75) +
    stroke('M2 58Q14 40 24 31Q31 24 44 21M20 35Q24 27 29 22M29 27Q35 29 41 28', '#223344', 1.2) +
    dot(28, 22, 2.0, '#b82e24') +
    dot(38, 22, 1.7, '#c63b30') +
    dot(43, 27, 1.4, '#b82e24') +
    dot(12, 11, 1.5, '#ffffff') +
    dot(26, 14, 1.1, '#ffffff') +
    dot(48, 12, 1.6, '#ffffff') +
    dot(60, 18, 1.2, '#ffffff') +
    dot(54, 34, 1.4, '#ffffff') +
    dot(16, 22, 1.0, '#ffffff'),
};

/** @param {ThemeSpec} theme */
export function specimen(theme) {
  const id = theme.id,
    key = 'proof-' + id,
    [top, horizon, floor] = theme.specimenPaper;
  const veil = theme.light ? theme.bg : theme.spot || theme.bg;
  return `<svg viewBox="0 0 120 64" preserveAspectRatio="none" aria-hidden="true" stroke-linejoin="round">
    <defs>
      <linearGradient id="${key}" x2="0%" y2="100%">
        <stop stop-color="${top}"/><stop offset=".53" stop-color="${horizon}"/><stop offset="1" stop-color="${floor}"/>
      </linearGradient>
      <linearGradient id="${key}-haze"><stop offset=".32" stop-color="${veil}" stop-opacity="0"/><stop offset=".67" stop-color="${veil}"/></linearGradient>
    </defs>
    <path fill="url(#${key})" d="M0 0H120V64H0Z"/>
    <g class="proof-drawing">${motifs[id]()}</g>
    <path fill="url(#${key}-haze)" d="M0 0H120V64H0Z"/>
  </svg>`;
}
