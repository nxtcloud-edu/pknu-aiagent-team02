import { listCases, play } from './engine.js';

export async function api(path, body) {
  if (path === '/api/health') return { ok: true, ai: false };
  if (path === '/api/cases') return listCases();
  return play(body.caseId, body.lines, { hangup: body.hangup === true, easy: body.easy === true });
}
