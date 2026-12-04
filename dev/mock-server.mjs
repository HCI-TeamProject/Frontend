// Local mock API server for testing the frontend without the Spring Boot backend.
// Listens on http://127.0.0.1:8080 (matching vite.config.js proxy `/api`).
import http from 'node:http';

const PORT = 8080;
const SIZE_WEIGHT = { S: 1, M: 3, L: 5 };

const users = [
  { id: 1, name: '채희준', email: 'noclick.heejun@moa.local', password: 'DemoTeam!2026', avatarUrl: null },
  { id: 2, name: '이지원', email: 'noclick.jiwon@moa.local', password: 'DemoTeam!2026', avatarUrl: null },
  { id: 3, name: '최성규', email: 'noclick.seonggyu@moa.local', password: 'DemoTeam!2026', avatarUrl: null },
  { id: 4, name: '정우준', email: 'noclick.woojun@moa.local', password: 'DemoTeam!2026', avatarUrl: null },
];

const teams = [
  {
    teamId: 1,
    name: '노클릭 · 팀플 기여 기록',
    description: 'HCI 팀 프로젝트 모아(Moa) 테스트 팀입니다.',
    inviteCode: 'NOCLICK1',
    members: [
      { userId: 1, name: '채희준', email: 'noclick.heejun@moa.local', role: 'LEADER', avatarUrl: null },
      { userId: 2, name: '이지원', email: 'noclick.jiwon@moa.local', role: 'MEMBER', avatarUrl: null },
      { userId: 3, name: '최성규', email: 'noclick.seonggyu@moa.local', role: 'MEMBER', avatarUrl: null },
      { userId: 4, name: '정우준', email: 'noclick.woojun@moa.local', role: 'MEMBER', avatarUrl: null },
    ],
  },
];

let nextRecId = 4;
let nextCommentId = 10;
let nextEvidenceId = 10;

const todayStr = (offsetDays = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.toLocaleDateString('sv-SE');
};

const contributions = [
  {
    contributionId: 1,
    teamId: 1,
    title: '사용자 인터뷰 및 요구사항 정리 (2인 참여)',
    type: 'RESEARCH',
    status: 'RECORDED',
    workDate: todayStr(-3),
    size: 'M',
    description: '팀플 경험자 5명 인터뷰를 진행하고 핵심 문제점을 도출했습니다.',
    createdBy: { userId: 1, name: '채희준' },
    participants: [
      { userId: 1, name: '채희준', role: '인터뷰 진행', share: 50 },
      { userId: 2, name: '이지원', role: '녹취록·요약', share: 50 },
    ],
    evidences: [
      { evidenceId: 1, type: 'LINK', name: '인터뷰 정리 문서', url: 'https://example.com/interview' },
    ],
    comments: [],
    openCommentCount: 0,
    evidenceCount: 1,
  },
  {
    contributionId: 2,
    teamId: 1,
    title: '대시보드 와이어프레임 시안 (1인 참여)',
    type: 'DESIGN',
    status: 'RECORDED',
    workDate: todayStr(-1),
    size: 'L',
    description: '대시보드와 기록 상세 화면의 초기 와이어프레임을 단독 제작했습니다.',
    createdBy: { userId: 3, name: '최성규' },
    participants: [
      { userId: 3, name: '최성규', role: 'UI/UX 디자인', share: 100 },
    ],
    evidences: [],
    comments: [],
    openCommentCount: 0,
    evidenceCount: 0,
  },
  {
    contributionId: 3,
    teamId: 1,
    title: 'API 명세 및 DB 스키마 초안 (3인 참여)',
    type: 'DEVELOPMENT',
    status: 'NEEDS_REVIEW',
    workDate: todayStr(0),
    size: 'M',
    description: '기여 기록, 근거 자료, 보완 의견 테이블 설계 및 엔드포인트 초안 작성.',
    createdBy: { userId: 4, name: '정우준' },
    participants: [
      { userId: 4, name: '정우준', role: '백엔드 설계', share: 50 },
      { userId: 2, name: '이지원', role: '프론트 연동 검토', share: 30 },
      { userId: 1, name: '채희준', role: '기획 검수', share: 20 },
    ],
    evidences: [],
    comments: [
      {
        commentId: 1,
        author: { userId: 2, name: '이지원' },
        commentType: 'CORRECTION',
        content: '수정 내역 조회 API 경로도 명세에 추가하면 좋겠습니다.',
        createdAt: new Date().toISOString(),
        resolved: false,
      },
    ],
    openCommentCount: 1,
    evidenceCount: 0,
  },
];

function readBody(req) {
  return new Promise(resolve => {
    const chunks = [];
    req.on('data', c => chunks.push(c));
    req.on('end', () => {
      const text = Buffer.concat(chunks).toString('utf8');
      if (!text) return resolve({});
      try { resolve(JSON.parse(text)); } catch { resolve({}); }
    });
  });
}

function send(res, status, data) {
  if (status === 204) {
    res.writeHead(204);
    return res.end();
  }
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(data));
}

function getUserFromReq(req) {
  const auth = req.headers.authorization || '';
  const token = auth.replace(/^Bearer\s+/i, '');
  const id = Number(token.replace('mock-token-', ''));
  return users.find(u => u.id === id) || null;
}

function normalizeParticipants(rawParticipants = []) {
  const count = rawParticipants.length || 1;
  const hasManual = rawParticipants.some(p => p.share != null && p.share !== '');
  const baseShare = Math.floor(100 / count);
  let rem = 100 - baseShare * count;
  return rawParticipants.map(p => {
    const u = users.find(x => x.id === Number(p.userId));
    const share = hasManual ? Number(p.share) : baseShare + (rem-- > 0 ? 1 : 0);
    return {
      userId: Number(p.userId),
      name: u?.name || `팀원${p.userId}`,
      role: p.role || '',
      share,
      avatarUrl: u?.avatarUrl || null,
    };
  });
}

function buildShares(teamId, excludeNeedsReview) {
  const team = teams.find(t => t.teamId === teamId);
  const list = contributions.filter(c => c.teamId === teamId && (!excludeNeedsReview || c.status !== 'NEEDS_REVIEW'));
  const memberTotals = new Map();
  for (const m of team.members) {
    memberTotals.set(m.userId, { userId: m.userId, name: m.name, currentMember: true, score: 0, contributionCount: 0, items: [] });
  }
  let teamScore = 0;
  for (const r of list) {
    const w = SIZE_WEIGHT[r.size] || 3;
    for (const p of r.participants) {
      const entry = memberTotals.get(p.userId);
      if (!entry) continue;
      const pts = w * (Number(p.share || 0) / 100);
      entry.score += pts;
      entry.contributionCount += 1;
      entry.items.push({ contributionId: r.contributionId, title: r.title, type: r.type, role: p.role, share: p.share });
      teamScore += pts;
    }
  }
  return {
    formula: '개인 기록 점수 = 작업 규모(S 1, M 3, L 5) × 참여 지분 · 개인 점수 합 ÷ 팀 점수 합 × 100',
    members: [...memberTotals.values()].map(m => ({
      ...m,
      percent: teamScore > 0 ? (m.score / teamScore) * 100 : 0,
    })),
  };
}

function buildTimeline(teamId, unit) {
  const list = contributions.filter(c => c.teamId === teamId);
  const map = new Map();
  for (const r of list) {
    const key = unit === 'MONTH' ? r.workDate.slice(0, 7) + '-01' : r.workDate;
    if (!map.has(key)) map.set(key, { periodStart: key, contributionCount: 0, byType: {} });
    const b = map.get(key);
    b.contributionCount += 1;
    b.byType[r.type] = (b.byType[r.type] || 0) + 1;
  }
  const buckets = [...map.values()]
    .sort((a, b) => a.periodStart.localeCompare(b.periodStart))
    .map(b => ({
      periodStart: b.periodStart,
      contributionCount: b.contributionCount,
      byType: Object.entries(b.byType).map(([type, count]) => ({ type, count })),
    }));
  return { buckets };
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://127.0.0.1:${PORT}`);
  const path = url.pathname.replace(/^\/api/, '');
  const method = req.method;

  if (path === '/auth/login' && method === 'POST') {
    const body = await readBody(req);
    const u = users.find(x => x.email === body.email && x.password === body.password);
    if (!u) return send(res, 401, { message: '이메일 또는 비밀번호가 올바르지 않아요.' });
    return send(res, 200, { accessToken: `mock-token-${u.id}`, user: { id: u.id, name: u.name, email: u.email, avatarUrl: u.avatarUrl } });
  }

  if (path === '/auth/signup' && method === 'POST') {
    const body = await readBody(req);
    const u = { id: users.length + 1, name: body.name || '새 팀원', email: body.email, password: body.password, avatarUrl: null };
    users.push(u);
    teams[0].members.push({ userId: u.id, name: u.name, email: u.email, role: 'MEMBER', avatarUrl: null });
    return send(res, 201, { accessToken: `mock-token-${u.id}`, user: { id: u.id, name: u.name, email: u.email, avatarUrl: null } });
  }

  const user = getUserFromReq(req);
  if (!user) return send(res, 401, { message: '로그인이 필요해요.' });

  if (path === '/users/me' && method === 'GET') {
    return send(res, 200, { id: user.id, name: user.name, email: user.email, avatarUrl: user.avatarUrl });
  }

  if (path === '/teams' && method === 'GET') {
    const myTeams = teams
      .filter(t => t.members.some(m => m.userId === user.id))
      .map(t => ({
        teamId: t.teamId,
        name: t.name,
        description: t.description,
        inviteCode: t.inviteCode,
        myRole: t.members.find(m => m.userId === user.id)?.role || 'MEMBER',
      }));
    return send(res, 200, myTeams);
  }

  const teamMatch = path.match(/^\/teams\/(\d+)$/);
  if (teamMatch && method === 'GET') {
    const t = teams.find(x => x.teamId === Number(teamMatch[1]));
    if (!t) return send(res, 404, { message: '팀을 찾을 수 없어요.' });
    return send(res, 200, { ...t, myRole: t.members.find(m => m.userId === user.id)?.role || 'MEMBER' });
  }

  const contribListMatch = path.match(/^\/teams\/(\d+)\/contributions$/);
  if (contribListMatch && method === 'GET') {
    const teamId = Number(contribListMatch[1]);
    return send(res, 200, contributions.filter(c => c.teamId === teamId));
  }
  if (contribListMatch && method === 'POST') {
    const teamId = Number(contribListMatch[1]);
    const body = await readBody(req);
    const created = {
      contributionId: nextRecId++,
      teamId,
      title: body.title,
      type: body.type,
      status: 'RECORDED',
      workDate: body.workDate,
      size: body.size || 'M',
      description: body.description || '',
      createdBy: { userId: user.id, name: user.name },
      participants: normalizeParticipants(body.participants),
      evidences: (body.evidences || []).map(ev => ({ ...ev, evidenceId: nextEvidenceId++ })),
      comments: [],
      openCommentCount: 0,
      evidenceCount: (body.evidences || []).length,
    };
    contributions.unshift(created);
    return send(res, 201, created);
  }

  const contribMatch = path.match(/^\/teams\/(\d+)\/contributions\/(\d+)$/);
  if (contribMatch) {
    const id = Number(contribMatch[2]);
    const idx = contributions.findIndex(c => c.contributionId === id);
    if (idx < 0) return send(res, 404, { message: '기록을 찾을 수 없어요.' });
    if (method === 'GET') return send(res, 200, contributions[idx]);
    if (method === 'PUT') {
      const body = await readBody(req);
      const prev = contributions[idx];
      const nextEvidences = [...prev.evidences, ...(body.evidences || []).map(ev => ({ ...ev, evidenceId: nextEvidenceId++ }))];
      contributions[idx] = {
        ...prev,
        title: body.title ?? prev.title,
        type: body.type ?? prev.type,
        workDate: body.workDate ?? prev.workDate,
        size: body.size ?? prev.size,
        description: body.description ?? prev.description,
        participants: body.participants ? normalizeParticipants(body.participants) : prev.participants,
        evidences: nextEvidences,
        evidenceCount: nextEvidences.length,
      };
      return send(res, 200, contributions[idx]);
    }
    if (method === 'DELETE') {
      contributions.splice(idx, 1);
      return send(res, 204);
    }
  }

  const commentMatch = path.match(/^\/teams\/(\d+)\/contributions\/(\d+)\/comments$/);
  if (commentMatch && method === 'POST') {
    const rec = contributions.find(c => c.contributionId === Number(commentMatch[2]));
    const body = await readBody(req);
    rec.comments.push({
      commentId: nextCommentId++,
      author: { userId: user.id, name: user.name },
      commentType: body.commentType || 'MISSING',
      content: body.content,
      createdAt: new Date().toISOString(),
      resolved: false,
    });
    rec.openCommentCount = rec.comments.filter(c => !c.resolved).length;
    rec.status = 'NEEDS_REVIEW';
    return send(res, 200, rec);
  }

  const resolveMatch = path.match(/^\/teams\/(\d+)\/contributions\/(\d+)\/comments\/(\d+)\/resolve$/);
  if (resolveMatch && method === 'PATCH') {
    const rec = contributions.find(c => c.contributionId === Number(resolveMatch[2]));
    const c = rec.comments.find(x => x.commentId === Number(resolveMatch[3]));
    const body = await readBody(req);
    if (c) {
      c.resolved = true;
      c.resolvedBy = { userId: user.id, name: user.name };
      c.resolutionNote = body.resolutionNote || '';
      c.resolvedAt = new Date().toISOString();
    }
    rec.openCommentCount = rec.comments.filter(x => !x.resolved).length;
    if (rec.openCommentCount === 0) rec.status = 'RESOLVED';
    return send(res, 200, rec);
  }

  const sharesMatch = path.match(/^\/teams\/(\d+)\/stats\/shares$/);
  if (sharesMatch && method === 'GET') {
    const exclude = url.searchParams.get('excludeNeedsReview') === 'true';
    return send(res, 200, buildShares(Number(sharesMatch[1]), exclude));
  }

  const timelineMatch = path.match(/^\/teams\/(\d+)\/stats\/timeline$/);
  if (timelineMatch && method === 'GET') {
    const unit = url.searchParams.get('unit') || 'WEEK';
    return send(res, 200, buildTimeline(Number(timelineMatch[1]), unit));
  }

  return send(res, 404, { message: `Mock API: ${method} ${path} 경로가 없습니다.` });
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Mock API server running at http://127.0.0.1:${PORT}`);
});
