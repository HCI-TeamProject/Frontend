// [디자인 수정 가이드]
// 이 파일은 기록 상세 페이지의 '기록 수정 내역' UI만 담당합니다.
// - 수정 이력 생성(diff) 및 저장 로직은 `src/lib/mvp.js`의 `buildEditDiff`, `loadRecordHistory`에 분리되어 있습니다.
// - `history` 배열([{ historyId, editedBy, editedAt, changes: [{ field, label, before, after }] }])을
//   사용해 타임라인, 아코디언, 모달 등 원하는 레이아웃으로 자유롭게 교체하세요.
import React from 'react';
import { History } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { timeLabel } from '../lib/constants.js';
import { loadRecordHistory } from '../lib/mvp.js';

export function RecordHistoryCard({ detail: d, teamId }) {
  // Backend may include `d.history` in the future; otherwise read MVP local history.
  const history = d.history || loadRecordHistory(teamId, d.contributionId);

  return (
    <Card className="gap-4" data-slot="record-history">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <History className="size-4 text-muted-foreground" />
          기록 수정 내역
          <span className="text-muted-foreground font-normal">{history.length}</span>
        </CardTitle>
        <CardDescription>누가 언제 어떤 내용을 수정했는지 확인할 수 있어요.</CardDescription>
      </CardHeader>
      <CardContent>
        {history.length ? (
          <ol className="grid gap-3">
            {history.map(entry => (
              <li key={entry.historyId} className="grid gap-1.5 rounded-md border px-3 py-2.5 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-medium">{entry.editedBy?.name || '팀원'}</span>
                  <span className="text-xs text-muted-foreground">{timeLabel(entry.editedAt)}</span>
                </div>
                <ul className="grid gap-1 text-xs text-muted-foreground">
                  {entry.changes.map((c, idx) => (
                    <li key={`${c.field}-${idx}`} className="flex flex-wrap gap-1.5">
                      <span className="font-medium text-foreground">{c.label}:</span>
                      <span className="line-through opacity-75">{c.before}</span>
                      <span aria-hidden="true">→</span>
                      <span className="text-foreground">{c.after}</span>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-sm text-muted-foreground">아직 수정된 내역이 없어요.</p>
        )}
      </CardContent>
    </Card>
  );
}
