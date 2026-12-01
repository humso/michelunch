// The bowl mascot: a steamy bowl with a kawaii face. Original drawings.
// bowlFace(expression) returns an SVG string (static markup, no user data).
// Expressions: happy, love, wink, sleepy, sad, grumpy.

const INK = '#2e2c2c';
const BOWL = '#fffbf7';
const TOMATO = '#f0502f';

const eye = (cx) => `<circle cx="${cx}" cy="58" r="4.8" fill="${INK}"/>`
  + `<circle cx="${cx - 1.6}" cy="56.2" r="1.6" fill="#fff"/>`;
const stroke = (d, w = 2.6) => `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const heart = (cx) => `<path d="M${cx} 62.5l-4.8-4.6a3 3 0 0 1 4.8-3.6 3 3 0 0 1 4.8 3.6z" fill="${TOMATO}"/>`;
const openSmile = `<path d="M43 64h14a7 7 0 0 1-14 0z" fill="${INK}"/>`
  + `<ellipse cx="50" cy="68.6" rx="3.4" ry="2" fill="${TOMATO}"/>`;
const browsUp = stroke('M33 50q5-4 10-1') + stroke('M57 49q5-3 10 1');

const FACES = {
  happy: browsUp + eye(40) + eye(60) + openSmile,
  love: browsUp + heart(40) + heart(60) + stroke('M45 66q5 4 10 0', 2.8),
  wink: browsUp + eye(40) + stroke('M55.5 59q4.5-5 9 0', 2.8) + openSmile,
  sleepy: stroke('M35 57q5 4 10 0', 2.8) + stroke('M55 57q5 4 10 0', 2.8)
    + `<circle cx="50" cy="67" r="2.4" fill="none" stroke="${INK}" stroke-width="2.2"/>`
    + stroke('M70 26h6l-6 6h6', 2.2) + stroke('M80 15h4l-4 4h4', 1.8),
  sad: stroke('M34 51l9-3') + stroke('M57 48l9 3') + eye(40) + eye(60) + stroke('M44 69q6-5 12 0', 2.8),
  grumpy: stroke('M34 47l9 4') + stroke('M57 51l9-4') + eye(40) + eye(60) + stroke('M45 68q5-3 10 0', 2.8),
};

/** A steamy bowl with a face. `steam` colour lets it sit on any background. */
export function bowlFace(expression = 'happy', { steam = INK } = {}) {
  const face = FACES[expression] ?? FACES.happy;
  const steamPaths = expression === 'sleepy' ? ''
    : `<g fill="none" stroke="${steam}" stroke-width="4" stroke-linecap="round">`
      + '<path d="M35 39q-5-6 0-12t0-12"/><path d="M50 39q-5-6 0-12t0-12"/><path d="M65 39q-5-6 0-12t0-12"/></g>';
  return `<svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">${steamPaths}`
    + `<path d="M16 46H84A34 34 0 0 1 16 46Z" fill="${BOWL}" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>`
    + `${face}</svg>`;
}
