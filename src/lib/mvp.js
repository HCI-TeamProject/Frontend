// MVP helpers for:
// 1. 5-level anonymous qualitative evaluation per contribution record
// 2. Team combined contribution (quantitative share % + cumulative qualitative score)
// 3. Record edit history tracking
//
// ============================================================================
// [백엔드 API 연동 가이드]
// 현재는 백엔드 엔드포인트가 확정되기 전이라 localStorage 기반으로 동작합니다.
// 기존 백엔드 호출 규칙(`src/lib/api.js`, `src/App.jsx`, `src/screens/AccountSettings.jsx` 참고):
//   - 모든 요청은 `import { api } from './api.js'` 사용 (자동으로 `/api` prefix + Bearer 토큰 포함)
//   - 기록 하위 리소스 경로 패턴: `/teams/${teamId}/contributions/${contributionId}/...`
//   - 통계 경로 패턴: `/teams/${teamId}/stats/...`
//   - 미구현 엔드포인트 판별(`AccountSettings.jsx` 패턴):
//     `const notReady = err => [404, 405, 501].includes(err.status) || (err.status === 500 && err.code === 'INTERNAL_ERROR');`
// ============================================================================

import { TYPES, SIZES } from './constants.js';

export const EVAL_LEVELS = [
  { score: 1, label: '미흡', short: '1단계' },
  { score: 2, label: '부족', short: '2단계' },
  { score: 3, label: '보통', short: '3단계' },
  { score: 4, label: '우수', short: '4단계' },
  { score: 5, label: '매우 우수', short: '5단계' },
];

const evalKey = teamId => `moa.mvp.evals.${teamId || 'default'}`;
const historyKey = teamId => `moa.mvp.history.${teamId || 'default'}`;

function readStore(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeStore(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors in MVP fallback
  }
}

// ---- 1. 5-Level Anonymous Qualitative Evaluation ----

/**
 * Determines whether `userId` can submit a qualitative evaluation for `detail`.
 * - 2+ participants: only participants of this record can evaluate anonymously.
 * - 1 participant: only other team members (who used the output) can evaluate anonymously.
 */
export function canEvaluateRecord(detail, userId, isTeamMember = true) {
  const participants = detail?.participants || [];
  if (!userId || !participants.length) {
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
  // TODO: 백엔드 API 연동 - 팀 전체 기록별 정성평가 목록 조회 (`src/App.jsx`의 `refresh()`에서 Promise.all로 함께 호출 권장)
  // 연동 예시:
  //   const data = await api(`/teams/${teamId}/evaluations`);
  // 기대 응답:
  //   { [contributionId]: [{ evalId, score, comment, usedOutput, isMine, updatedAt }] }
  return readStore(evalKey(teamId), {});
}

export function loadRecordEvaluations(teamId, contributionId) {
  // TODO: 백엔드 API 연동 - 특정 기록의 익명 정성평가 조회 (`QualitativeEvaluationCard.jsx`에서 async useEffect로 호출)
  // 연동 예시:
  //   return await api(`/teams/${teamId}/contributions/${contributionId}/evaluations`);
  // 기대 응답:
  //   [{ evalId, score, comment, usedOutput, isMine, updatedAt }]
  // 주의: 익명성 보장을 위해 서버 응답에는 타인의 evaluatorId/name을 포함하지 않고 `isMine: boolean`만 내려주어야 함
  const all = loadTeamEvaluations(teamId);
  return all[String(contributionId)] || [];
}

export function saveRecordEvaluation(teamId, contributionId, userId, { score, comment = '', usedOutput = false }) {
  // TODO: 백엔드 API 연동 - 기록 정성평가 등록/수정 (1인 1표, 익명)
  // 연동 예시 (`src/App.jsx`의 `changeDetail` 패턴 참고):
  //   return await api(`/teams/${teamId}/contributions/${contributionId}/evaluations`, {
  //     method: 'PUT',
  //     body: { score: Number(score), comment: comment.trim(), usedOutput: Boolean(usedOutput) },
  //   });
  // 기대 응답: 저장 후 해당 기록의 전체 평가 목록 `[{ evalId, score, comment, usedOutput, isMine, updatedAt }]`
  const key = evalKey(teamId);
  const all = readStore(key, {});
  const recKey = String(contributionId);
  const list = [...(all[recKey] || [])];
  const idx = list.findIndex(item => String(item.evaluatorId) === String(userId));
  const entry = {
    evalId: idx >= 0 ? list[idx].evalId : `eval-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    evaluatorId: userId,
    score: Number(score),
    comment: comment.trim(),
    usedOutput: Boolean(usedOutput),
    updatedAt: new Date().toISOString(),
  };
  if (idx >= 0) list[idx] = entry;
  else list.push(entry);
  all[recKey] = list;
  writeStore(key, all);
  return list;
}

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
      updatedAt: ev.updatedAt,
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
  // TODO: 백엔드 API 연동 - 팀플 합산 기여도(정량 + 기록별 정성평가 합산) 조회
  // 연동 예시 (`src/App.jsx`의 `api('/teams/${teamId}/stats/shares')` 패턴과 동일):
  //   const combined = await api(`/teams/${teamId}/stats/combined?excludeNeedsReview=${exclude}`);
  // 기대 응답:
  //   { members: [{ userId, name, quantitativePercent, qualitativeTotalScore, qualitativeAverage, evaluatedRecordCount, totalEvalCount }] }
  // 서버가 위 집계를 내려주면 `Timeline.jsx`, `Dashboard.jsx`에서 이 함수 대신 서버 응답을 바로 표시하면 됨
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
    entry.qualitativeTotalScore = Number(entry.qualitativeTotalScore.toFixed(1));
    entry.qualitativeAverage = entry.evaluatedRecordCount
      ? Number((entry.qualitativeTotalScore / entry.evaluatedRecordCount).toFixed(1))
      : 0;
  }

  return byMember;
}

// ---- 3. Record Edit History ----

function formatParticipantsSummary(participants = [], memberMap = {}) {
  if (!participants.length) return '없음';
  return participants
    .map(p => {
      const name = p.name || memberMap[String(p.userId)] || `#${p.userId}`;
      const parts = [name];
      if (p.role) parts.push(p.role);
      if (p.share != null && p.share !== '') parts.push(`${p.share}%`);
      return parts.join(' · ');
    })
    .join(', ');
}

export function buildEditDiff(before, after, editor, teamMembers = [], addedFilesCount = 0) {
  if (!before || !after) return null;
  const memberMap = Object.fromEntries(teamMembers.map(m => [String(m.userId), m.name]));
  const changes = [];

  if ((before.title || '') !== (after.title || '')) {
    changes.push({ field: 'title', label: '제목', before: before.title || '(없음)', after: after.title || '(없음)' });
  }
  if ((before.type || '') !== (after.type || '')) {
    changes.push({
      field: 'type',
      label: '기여 유형',
      before: TYPES[before.type]?.[0] || before.type,
      after: TYPES[after.type]?.[0] || after.type,
    });
  }
  if ((before.workDate || '') !== (after.workDate || '')) {
    changes.push({ field: 'workDate', label: '작업일', before: before.workDate || '-', after: after.workDate || '-' });
  }
  if ((before.size || '') !== (after.size || '')) {
    changes.push({
      field: 'size',
      label: '작업 규모',
      before: SIZES[before.size]?.split(' · ')[0] || before.size,
      after: SIZES[after.size]?.split(' · ')[0] || after.size,
    });
  }
  if ((before.description || '') !== (after.description || '')) {
    changes.push({
      field: 'description',
      label: '작업 내용',
      before: before.description ? (before.description.length > 40 ? `${before.description.slice(0, 40)}…` : before.description) : '(비어 있음)',
      after: after.description ? (after.description.length > 40 ? `${after.description.slice(0, 40)}…` : after.description) : '(비어 있음)',
    });
  }

  const prevPart = formatParticipantsSummary(before.participants, memberMap);
  const nextPart = formatParticipantsSummary(after.participants, memberMap);
  if (prevPart !== nextPart) {
    changes.push({ field: 'participants', label: '참여자 및 지분', before: prevPart, after: nextPart });
  }

  const addedEvidences = (after.evidences?.length || 0) + addedFilesCount;
  if (addedEvidences > 0) {
    changes.push({
      field: 'evidences',
      label: '근거 자료',
      before: `${before.evidences?.length || 0}개`,
      after: `${(before.evidences?.length || 0) + addedEvidences}개 (+${addedEvidences}개 추가)`,
    });
  }

  if (!changes.length) return null;

  return {
    historyId: `hist-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    editedBy: { userId: editor?.id, name: editor?.name || '팀원' },
    editedAt: new Date().toISOString(),
    changes,
  };
}

export function loadRecordHistory(teamId, contributionId) {
  // TODO: 백엔드 API 연동 - 기록 수정 내역 조회 (`RecordHistoryCard.jsx` 참고)
  // 방법 1: `GET /teams/${teamId}/contributions/${contributionId}` 응답(`detail.history`)에 포함해서 내려주기 (가장 간단)
  // 방법 2: 별도 엔드포인트 호출:
  //   return await api(`/teams/${teamId}/contributions/${contributionId}/history`);
  // 기대 응답:
  //   [{ historyId, editedBy: { userId, name }, editedAt, changes: [{ field, label, before, after }] }]
  const all = readStore(historyKey(teamId), {});
  return all[String(contributionId)] || [];
}

export function appendRecordHistory(teamId, contributionId, entry) {
  // TODO: 백엔드 API 연동
  // 서버에서 `PUT /teams/${teamId}/contributions/${contributionId}` 처리 시 DB에 수정 이력을 자동 저장하고
  // `detail.history`로 내려주면 `App.jsx`의 `appendRecordHistory(...)` 호출은 제거하면 됨
  if (!entry) return loadRecordHistory(teamId, contributionId);
  const key = historyKey(teamId);
  const all = readStore(key, {});
  const recKey = String(contributionId);
  const next = [entry, ...(all[recKey] || [])];
  all[recKey] = next;
  writeStore(key, all);
  return next;
}
