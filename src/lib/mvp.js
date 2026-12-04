// Shared evaluation APIs and display helpers. Server owns authorization and history.
import { api } from './api.js';

export const EVAL_LEVELS = [
  { score: 1, label: '미흡', short: '1단계' },
  { score: 2, label: '부족', short: '2단계' },
  { score: 3, label: '보통', short: '3단계' },
  { score: 4, label: '우수', short: '4단계' },
  { score: 5, label: '매우 우수', short: '5단계' },
];

// ---- 1. 5-Level Anonymous Qualitative Evaluation ----

/**
 * Determines whether `userId` can submit a qualitative evaluation for `detail`.
 * - 2+ participants: only participants of this record can evaluate anonymously.
 * - 1 participant: only other team members (who used the output) can evaluate anonymously.
 */
export function canEvaluateRecord(detail, userId, isTeamMember = true) {
  const participants = detail?.participants || [];
  if (!userId || !isTeamMember || !participants.length) {
    return { allowed: false, mode: 'NONE', reason: '평가할 수 있는 참여자 정보가 없어요.' };
  }
  const isParticipant = participants.some(p => String(p.userId) === String(userId));
  if (participants.length === 1) {
    if (isParticipant) {
      return {
        allowed: false,
        mode: 'CONSUMER',
        reason: '혼자 진행한 기록은 결과물을 사용한 다른 팀원이 익명으로 평가해요.',
      };
    }
    if (!isTeamMember) {
      return { allowed: false, mode: 'CONSUMER', reason: '팀원만 평가할 수 있어요.' };
    }
    return {
      allowed: true,
      mode: 'CONSUMER',
      reason: '1인 기여 기록이에요. 결과물을 사용한 팀원으로서 익명으로 평가할 수 있어요.',
    };
  }
  if (!isParticipant) {
    return {
      allowed: false,
      mode: 'PARTICIPANTS',
      reason: '2명 이상이 참여한 기록은 해당 기록의 참여자끼리만 익명으로 평가할 수 있어요.',
    };
  }
  return {
    allowed: true,
    mode: 'PARTICIPANTS',
    reason: '함께 참여한 기여자끼리 익명으로 5단계 평가를 남길 수 있어요.',
  };
}

export function loadTeamEvaluations(teamId) {
  return api(`/teams/${teamId}/evaluations`);
}
export function loadRecordEvaluations(teamId, contributionId) {
  return api(`/teams/${teamId}/contributions/${contributionId}/evaluations`);
}
export function saveRecordEvaluation(teamId, contributionId, userId, { score, comment = '', usedOutput = false }) {
  return api(`/teams/${teamId}/contributions/${contributionId}/evaluations`, {
    method: 'PUT', body: { score: Number(score), comment: comment.trim(), usedOutput: Boolean(usedOutput) },
  });
}

// Other people's individual ratings and comments appear only from this many ratings on.
export const MIN_REVIEWS_SHOWN = 3;

export function summarizeEvaluations(evaluations = [], currentUserId) {
  const count = evaluations.length;
  const distribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  let sum = 0;
  let myEvaluation = null;

  const anonymousReviews = evaluations.map((ev, index) => {
    const s = Math.min(5, Math.max(1, Number(ev.score) || 0));
    if (s >= 1 && s <= 5) {
      distribution[s] += 1;
      sum += s;
    }
    const isMine = ev.isMine ?? (currentUserId != null && String(ev.evaluatorId) === String(currentUserId));
    if (isMine) myEvaluation = { ...ev, score: s, isMine: true };
    // Never expose evaluatorId to the UI so reviews stay anonymous.
    return {
      id: ev.evalId || `anon-${index}`,
      score: s,
      comment: ev.comment || '',
      usedOutput: Boolean(ev.usedOutput),
      // No timestamp: in a small team, when someone rated is a clue to who rated.
      isMine,
    };
  });

  return {
    count,
    average: count ? sum / count : 0,
    distribution,
    myEvaluation,
    anonymousReviews,
  };
}

// ---- 2. Team Combined Contribution (Quantitative + Qualitative) ----

/**
 * Aggregates per-record qualitative evaluations for each team member.
 * Quantitative share % comes from `/teams/:teamId/stats/shares` (or local fallback).
 */
export function computeTeamQualitativeStats(records = [], members = [], teamEvalsMap = {}) {
  const byMember = {};
  for (const m of members) {
    byMember[String(m.userId)] = {
      userId: m.userId,
      qualitativeTotalScore: 0,
      evaluatedRecordCount: 0,
      totalEvalCount: 0,
      qualitativeAverage: 0,
    };
  }

  for (const r of records) {
    const evals = teamEvalsMap[String(r.contributionId)] || [];
    if (!evals.length) continue;
    const avg = evals.reduce((acc, ev) => acc + Number(ev.score || 0), 0) / evals.length;
    for (const p of r.participants || []) {
      const target = byMember[String(p.userId)];
      if (!target) continue;
      target.qualitativeTotalScore += avg;
      target.evaluatedRecordCount += 1;
      target.totalEvalCount += evals.length;
    }
  }

  for (const entry of Object.values(byMember)) {
    entry.qualitativeAverage = entry.evaluatedRecordCount
      ? Number((entry.qualitativeTotalScore / entry.evaluatedRecordCount).toFixed(1))
      : 0;
    entry.qualitativeTotalScore = Number(entry.qualitativeTotalScore.toFixed(1));
  }

  return byMember;
}

/**
 * What to show for a member's qualitative result. The average says how well
 * their records were rated; the record count says how much it rests on. A sum
 * would mostly count records again, which the quantitative share already does.
 */
export function qualitativeLabel(stat) {
  if (!stat?.evaluatedRecordCount) return null;
  return `정성 ${formatAverage(stat.qualitativeAverage)} · ${stat.evaluatedRecordCount}건`;
}

/**
 * Averages are shown in steps of 0.5. An exact average lets someone work out a
 * new rating from how the number moved (yesterday 3 × 4.0, today 4 × 3.5, so
 * the new one is 2); in steps of 0.5 one more rating often leaves it unchanged.
 */
export function formatAverage(value) {
  return (Math.round(Number(value || 0) * 2) / 2).toFixed(1);
}
