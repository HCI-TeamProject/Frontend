import React from 'react';
import { History } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { timeLabel } from '../lib/constants.js';


export function RecordHistoryCard({ detail: d, teamId }) {
  // The server captures changes and supplies the shared audit trail.
  const history = (d.histories || []).map(h => ({
    historyId: h.historyId, editedBy: h.editor, editedAt: h.changedAt,
    changes: [{field:h.field || h.action, label:h.field || h.actionLabel, before:h.before ?? '(없음)', after:h.after ?? '(없음)'}],
  })).sort((a,b) => b.historyId - a.historyId);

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
