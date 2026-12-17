// Which windows exist, and which workspace shows which.
import tasks from './tasks.js';
import notes from './notes.js';
import links from './links.js';
import drops from './drops.js';
import peeks from './peeks.js';
import calendar from './calendar.js';
import workouts from './workouts.js';
import watchlist from './watchlist.js';

export const APPS = Object.fromEntries([tasks, notes, links, drops, peeks, calendar, workouts, watchlist].map((a) => [a.type, a]));

const BASE = ['tasks', 'notes', 'links'];
export const WORKSPACE_APPS = {
  KIHL: ['drops', 'peeks', ...BASE],
  Studies: ['calendar', ...BASE],
  Training: ['workouts', ...BASE],
  Investments: ['watchlist', ...BASE],
  Admin: [...BASE],
};

// First-time arrangement of windows. Numbers are fractions of the desk.
const PLANS = {
  KIHL:        [['drops', 0, 0, .62, .6], ['peeks', .62, 0, .38, .6], ['tasks', 0, .6, .31, .4], ['notes', .31, .6, .42, .4], ['links', .73, .6, .27, .4]],
  Studies:     [['calendar', 0, 0, .66, 1], ['tasks', .66, 0, .34, .5], ['notes', .66, .5, .34, .5]],
  Training:    [['workouts', 0, 0, .55, 1], ['tasks', .55, 0, .45, .45], ['notes', .55, .45, .45, .55]],
  Investments: [['watchlist', 0, 0, .64, .62], ['notes', 0, .62, .64, .38], ['tasks', .64, 0, .36, .55], ['links', .64, .55, .36, .45]],
  Admin:       [['tasks', 0, 0, .4, 1], ['notes', .4, 0, .6, .62], ['links', .4, .62, .6, .38]],
};

export function DEFAULT_LAYOUT(ws, rect) {
  const M = 32, G = 16;                    // outer margin, gap between windows
  const W = Math.max(rect.width, 900) - M * 2, H = Math.max(rect.height, 560) - M * 2;
  return PLANS[ws].map(([type, fx, fy, fw, fh]) => ({
    type,
    x: Math.round(M + fx * W + (fx ? G / 2 : 0)),
    y: Math.round(M + fy * H + (fy ? G / 2 : 0)),
    w: Math.round(fw * W - (fx ? G / 2 : 0) - (fx + fw < .99 ? G / 2 : 0)),
    h: Math.round(fh * H - (fy ? G / 2 : 0) - (fy + fh < .99 ? G / 2 : 0)),
  }));
}
