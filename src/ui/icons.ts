export const ICON: Record<string, string> = {
  focus:
    '<circle cx="32" cy="32" r="18"/><circle cx="32" cy="32" r="8"/><circle cx="32" cy="32" r="1.7" fill="currentColor" stroke="none"/>',
  deep: '<rect x="19" y="19" width="26" height="26"/><rect x="23.5" y="23.5" width="17" height="17" transform="rotate(45 32 32)"/>',
  relax:
    '<path d="M6 29c7-9 13-9 20 0s13 9 20 0c3-4 7-5 12-3"/><path d="M6 38c7-9 13-9 20 0s13 9 20 0c3-4 7-5 12-3"/>',
  sleep:
    '<path d="M38.5 20A15 15 0 1 0 45.1 38.1A11 11 0 0 1 38.5 20Z"/><circle cx="46" cy="20" r="1.3" fill="currentColor" stroke="none"/><circle cx="51" cy="28" r="1" fill="currentColor" stroke="none"/>',
  recovery:
    '<path d="M20 44C20 28 31 18 46 18C46 33 36 44 20 44Z"/><path d="M17 47L38 26"/>',
  temple:
    '<path d="M29 17a3 3 0 0 1 6 0"/><path d="M21.5 27C21.5 20.5 26 17 32 17S42.5 20.5 42.5 27C42.5 36 43 41.5 46 47H18C21 41.5 21.5 36 21.5 27Z"/><path d="M21.6 34h20.8"/><circle cx="32" cy="41" r="2.2"/>',
  cradle:
    '<path d="M12 31Q32 59 52 31Q32 45 12 31Z"/><path d="M32 11l1.3 3.7 3.7 1.3-3.7 1.3-1.3 3.7-1.3-3.7-3.7-1.3 3.7-1.3z" fill="currentColor" stroke="none"/>',
  wobble:
    '<path d="M32 15C43 14 49 22 48 32C47 42 40 49 31 48C21 47 15 41 16 31C17 21 22 16 32 15Z"/><circle cx="27" cy="30" r="2" fill="currentColor" stroke="none"/><circle cx="37" cy="29" r="2" fill="currentColor" stroke="none"/><path d="M27 37q5 4 10 0"/>',
  heart:
    '<path d="M32 44c-9-6-14-11-14-17a7 7 0 0 1 14-2a7 7 0 0 1 14 2c0 6-5 11-14 17z"/>',
  bars: '<path d="M22 44V30M32 44V20M42 44V34"/>',
};
export const icon = (id: string) =>
  `<svg class="ic" viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="32" cy="32" r="30.5"/>${ICON[id]}</svg>`;
let brandN = 0;
/* brand glyph: a drop landing off-centre in a pond, rings clipped by the outer circle */
export const brand = () => {
  const id = 'bc' + brandN++;
  return `<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><defs><clipPath id="${id}"><circle cx="32" cy="32" r="30"/></clipPath></defs><circle cx="32" cy="32" r="30.5"/><g clip-path="url(#${id})"><circle cx="25" cy="38" r="9"/><circle cx="25" cy="38" r="17" opacity=".6"/><circle cx="25" cy="38" r="25" opacity=".3"/></g><circle cx="25" cy="38" r="2.6" fill="currentColor" stroke="none"/></svg>`;
};
const sv = (d: string, w = 22) =>
  `<svg viewBox="0 0 24 24" width="${w}" height="${w}" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
export const UI = {
  play: '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M8 5.5v13l11-6.5z" fill="currentColor"/></svg>',
  pause:
    '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><rect x="6.5" y="5" width="3.6" height="14" rx="1.3" fill="currentColor"/><rect x="13.9" y="5" width="3.6" height="14" rx="1.3" fill="currentColor"/></svg>',
  regen: sv(
    '<path d="M19.5 10.5A7.7 7.7 0 0 0 6 7.2M4.5 13.5A7.7 7.7 0 0 0 18 16.8"/><path d="M5.5 3.5v3.9h3.9M18.5 20.5v-3.9h-3.9"/>',
  ),
  timer: sv(
    '<circle cx="12" cy="13.5" r="7.5"/><path d="M12 13.5V9.5M10 3h4"/>',
    21,
  ),
  vol: sv(
    '<path d="M4 9.5h3.5L12 6v12l-4.5-3.5H4z"/><path d="M15.5 9.2a4 4 0 0 1 0 5.6M18 6.8a7.5 7.5 0 0 1 0 10.4"/>',
  ),
  down: sv('<path d="M6 9.5l6 6 6-6"/>'),
  back: sv('<path d="M14.5 6l-6 6 6 6"/>'),
  chev: sv('<path d="M9.5 6l6 6-6 6"/>', 18),
  info: sv(
    '<circle cx="12" cy="6.5" r="1.1" fill="currentColor" stroke="none"/><path d="M10 11h2v7.5M10 18.5h4.5"/>',
    20,
  ),
  heart: sv(
    '<path d="M12 19.5c-5-3.4-8-6.3-8-9.6A4.2 4.2 0 0 1 12 7.6a4.2 4.2 0 0 1 8 2.3c0 3.3-3 6.2-8 9.6z"/>',
    21,
  ),
  heartOn:
    '<svg viewBox="0 0 24 24" width="21" height="21" aria-hidden="true"><path d="M12 19.5c-5-3.4-8-6.3-8-9.6A4.2 4.2 0 0 1 12 7.6a4.2 4.2 0 0 1 8 2.3c0 3.3-3 6.2-8 9.6z" fill="currentColor"/></svg>',
  arrow: sv('<path d="M5 12h14M13 6l6 6-6 6"/>', 20),
  gear: sv(
    '<circle cx="12" cy="12" r="3"/><path d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M5.6 18.4l1.8-1.8M16.6 7.4l1.8-1.8"/>',
    20,
  ),
  x: sv('<path d="M7 7l10 10M17 7L7 17"/>', 18),
  note: sv(
    '<path d="M9 17.5V6.5l10-2v11"/><circle cx="6.8" cy="17.5" r="2.2"/><circle cx="16.8" cy="15.5" r="2.2"/>',
    18,
  ),
  sliders: sv(
    '<path d="M6 4v16M12 4v16M18 4v16"/><circle cx="6" cy="14" r="2" fill="var(--bg)"/><circle cx="12" cy="8" r="2" fill="var(--bg)"/><circle cx="18" cy="16" r="2" fill="var(--bg)"/>',
    18,
  ),
  steps: sv('<path d="M4 7h9M4 12h14M4 17h6"/>', 18),
};
export const FACE = {
  like: sv(
    '<circle cx="12" cy="12" r="9"/><circle cx="9" cy="10" r=".8" fill="currentColor"/><circle cx="15" cy="10" r=".8" fill="currentColor"/><path d="M8.5 14q3.5 3 7 0"/>',
    36,
  ),
  meh: sv(
    '<circle cx="12" cy="12" r="9"/><circle cx="9" cy="10" r=".8" fill="currentColor"/><circle cx="15" cy="10" r=".8" fill="currentColor"/><path d="M9 15h6"/>',
    36,
  ),
  dislike: sv(
    '<circle cx="12" cy="12" r="9"/><circle cx="9" cy="10" r=".8" fill="currentColor"/><circle cx="15" cy="10" r=".8" fill="currentColor"/><path d="M8.5 16q3.5-3 7 0"/>',
    36,
  ),
};
