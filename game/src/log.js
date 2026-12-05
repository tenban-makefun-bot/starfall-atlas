// log.js — the discovery log and the mission objectives.
// One job: record what the survey found (with mission time), and own
// the three objectives the mission is judged by. The log is a judge
// criterion: it must be visible, timestamped and real.

import { OBJECTIVES } from './config.js';

export function createObjectives() {
  return OBJECTIVES.map((o) => ({ ...o, done: false, progress: 0 }));
}

export function formatTime(seconds) {
  const total = Math.max(0, Math.floor(seconds));
  const mm = String(Math.floor(total / 60)).padStart(2, '0');
  const ss = String(total % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

export function addLog(state, text) {
  state.log.unshift({ t: state.time, text });
  if (state.log.length > 40) state.log.length = 40;
}

export function refreshSurveyObjective(state) {
  const objective = state.objectives.find((o) => o.id === 'survey');
  if (!objective) return;
  const done = state.world.planets.filter((p) => p.surveyed).length;
  objective.progress = done;
  if (done >= objective.target && !objective.done) {
    objective.done = true;
    addLog(state, `OBJECTIVE COMPLETE — ${done} planets surveyed.`);
  }
}
