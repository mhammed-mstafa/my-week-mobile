// Colours of the web app's :root tokens, converted from oklch to hex (React Native has no oklch).
export const C = {
  bg: '#0f1320', paper: '#161b29', ink: '#f2eee3', ink2: '#b0b8c8', moon: '#f2d89a', moonInk: '#101524', moonDark: '#202635',
  mare: '#d5ba82', miss: '#9ea5b2', danger: '#f68678', rule: 'rgba(206,216,236,0.14)', ruleStrong: 'rgba(206,216,236,0.3)', wash: 'rgba(206,216,236,0.06)',
  periods: { sobh: '#7fc4ec', dhuhr: '#e8d66b', asr: '#f0a556', maghrib: '#ee8676', isha: '#9e9ce1' },
};
export const FONT = { body: 'Cairo_400Regular', bold: 'Cairo_700Bold', semi: 'Cairo_600SemiBold', hand: 'ArefRuqaa_700Bold' };
// Derived tints, the same percentages the web CSS uses (color-mix with transparent / the page background).
export const T = {
  moonTint: 'rgba(242,216,154,0.09)', moonTint14: 'rgba(242,216,154,0.14)', missFill: 'rgba(158,165,178,0.16)', missLegend: 'rgba(158,165,178,0.28)',
  alertBg: '#2a2429', alertBorder: 'rgba(240,174,92,0.55)', alert: '#f0ae5c', glow: 'rgba(36,45,72,0.7)',
};
export const LINKS = [
  ['linkedin-logo', 'لينكدإن', 'https://www.linkedin.com/in/mhamed-mstafa/'],
  ['github-logo', 'جيتهاب', 'https://github.com/moh123mos'],
  ['globe-simple', 'البورتفوليو', 'https://muhamed-mustafa.dev/'],
];

// The calligraphic heading font has tall marks above and below the line: give every heading a roomy line box so nothing is clipped.
export const hand = size => ({ fontFamily: FONT.hand, fontSize: size, lineHeight: Math.round(size * 1.9), paddingTop: Math.round(size * 0.18), paddingBottom: Math.round(size * 0.12) });
