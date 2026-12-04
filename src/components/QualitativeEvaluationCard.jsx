// [디자인 수정 가이드]
// 이 파일은 기록 상세 페이지의 '익명 정성평가 5단계' UI만 담당합니다.
// - 평가 권한 판별(2명 이상: 참여자끼리 / 1명: 결과물 사용자), 익명화, 저장 로직은 `src/lib/mvp.js`에 분리되어 있습니다.
// - `summary` ({ count, average, distribution, myEvaluation, anonymousReviews })와
//   `canEval` ({ allowed, mode, reason }) 값을 그대로 사용하여 카드/별점/모달 등 원하는 디자인으로 자유롭게 교체하세요.
// - 주의: 익명성 유지를 위해 타인의 평가자 이름/ID는 UI에 표시하지 마세요.
import React, { useEffect, useState } from 'react';
import { Star } from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { Textarea } from '@/components/ui/textarea';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { timeLabel } from '../lib/constants.js';
import {
  EVAL_LEVELS,
  canEvaluateRecord,
  loadRecordEvaluations,
  saveRecordEvaluation,
  summarizeEvaluations,
} from '../lib/mvp.js';

export function QualitativeEvaluationCard({ detail: d, teamId, userId, isTeamMember = true, onEvaluationSaved }) {
  const [evaluations, setEvaluations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const summary = summarizeEvaluations(evaluations, userId);
  const canEval = canEvaluateRecord(d, userId, isTeamMember);
  const [score, setScore] = useState(summary.myEvaluation ? String(summary.myEvaluation.score) : '');
  const [comment, setComment] = useState(summary.myEvaluation?.comment || '');
  const [usedOutput, setUsedOutput] = useState(Boolean(summary.myEvaluation?.usedOutput));
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true); setError(''); setEvaluations([]);
    loadRecordEvaluations(teamId, d.contributionId).then(list => {
      if (!active) return;
      setEvaluations(list);
      const next = summarizeEvaluations(list, userId);
      setScore(next.myEvaluation ? String(next.myEvaluation.score) : '');
      setComment(next.myEvaluation?.comment || '');
      setUsedOutput(Boolean(next.myEvaluation?.usedOutput));
    }).catch(e => { if (active) setError(e.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [teamId, d.contributionId, userId]);

  async function handleSubmit(e) {
    e.preventDefault();
    if (saving || loading) return;
    setError('');
    if (!score) {
      setError('5단계 중 하나를 선택해주세요.');
      return;
    }
    if (canEval.mode === 'CONSUMER' && !usedOutput) {
      setError('1인 기여 기록은 결과물을 사용한 팀원만 평가할 수 있어요.');
      return;
    }
    setSaving(true);
    try {
    const nextList = await saveRecordEvaluation(teamId, d.contributionId, userId, {
      score: Number(score),
      comment,
      usedOutput: canEval.mode === 'CONSUMER' ? usedOutput : false,
    });
    setEvaluations(nextList);
    toast.success(summary.myEvaluation ? '익명 정성평가를 수정했어요.' : '익명 정성평가를 등록했어요.');
    onEvaluationSaved?.();
    } catch(e) { setError(e.message); } finally { setSaving(false); }
  }

  return (
    <Card className="gap-4" data-slot="qualitative-evaluation">
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2">
            익명 정성평가
            <span className="text-muted-foreground font-normal">{summary.count}명</span>
          </CardTitle>
          {summary.count > 0 && (
            <Badge variant="secondary" className="gap-1 tabular-nums">
              <Star className="size-3.5 fill-current text-primary" />
              평균 {summary.average.toFixed(1)} / 5.0
            </Badge>
          )}
        </div>
        <CardDescription>{canEval.reason} 평가자 이름은 공개하지 않지만 소규모 팀에서는 내용으로 작성자를 추측할 수 있어요.</CardDescription>
      </CardHeader>

      <CardContent className="grid gap-4">
        {loading ? <p role="status">평가를 불러오는 중이에요.</p> : summary.count > 0 ? (
          <ul className="grid gap-2">
            {summary.anonymousReviews.map(rev => {
              const level = EVAL_LEVELS.find(l => l.score === rev.score);
              return (
                <li key={rev.id} className="grid gap-1 rounded-md border px-3 py-2.5 text-sm">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium">익명 평가</span>
                    <Badge variant="outline" className="tabular-nums">
                      {level ? `${level.score}단계 · ${level.label}` : `${rev.score}점`}
                    </Badge>
                    {rev.usedOutput && <Badge variant="secondary">결과물 사용</Badge>}
                    {rev.isMine && (
                      <Badge variant="outline" className="border-primary/40 bg-primary-soft text-primary">
                        내 평가
                      </Badge>
                    )}
                    <span className="text-muted-foreground ml-auto text-xs">{timeLabel(rev.updatedAt)}</span>
                  </div>
                  {rev.comment && <p className="text-muted-foreground text-sm leading-relaxed">{rev.comment}</p>}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">아직 등록된 정성평가가 없어요.</p>
        )}

        {error && !canEval.allowed && <p role="alert">{error}</p>}
        <Separator />

        {canEval.allowed ? (
          <form className="grid gap-3" onSubmit={handleSubmit}>
            {canEval.mode === 'CONSUMER' && (
              <label className="flex cursor-pointer items-center gap-2 text-sm">
                <Checkbox checked={usedOutput} onCheckedChange={v => { setUsedOutput(v === true); setError(''); }} />
                <span>이 작업의 결과물을 실제로 사용했어요</span>
              </label>
            )}
            <div className="grid gap-2">
              <Label id="qual-eval-label">5단계 정성평가 (익명)</Label>
              <ToggleGroup
                type="single"
                variant="outline"
                value={score}
                onValueChange={v => { if (v) { setScore(v); setError(''); } }}
                aria-labelledby="qual-eval-label"
                className="flex flex-wrap justify-start gap-1.5"
              >
                {EVAL_LEVELS.map(l => (
                  <ToggleGroupItem key={l.score} value={String(l.score)} className="cursor-pointer px-3 text-xs sm:text-sm">
                    {l.score} · {l.label}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="qual-eval-comment" className="sr-only">익명 평가 의견</Label>
              <Textarea
                id="qual-eval-comment"
                rows={2}
                maxLength={500}
                value={comment}
                onChange={e => setComment(e.target.value)}
                placeholder="기여의 완성도나 협업에 대한 익명 의견을 남겨주세요 (선택)"
              />
            </div>
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
            <div className="flex justify-end">
              <Button type="submit" disabled={saving || loading} size="sm" className="cursor-pointer">
                {summary.myEvaluation ? '내 평가 수정' : '익명 평가 등록'}
              </Button>
            </div>
          </form>
        ) : (
          <p className="rounded-md bg-muted/50 px-3 py-2 text-xs text-muted-foreground">{canEval.reason}</p>
        )}
      </CardContent>
    </Card>
  );
}
