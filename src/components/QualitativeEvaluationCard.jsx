// 기록 상세의 '기여는 어땠나요' 카드(익명 별점). 별 5개로 평가하고, 한 줄 의견은 선택이에요.
// - 평가 권한 판별, 익명화, 저장 로직은 `src/lib/mvp.js`에 있어요.
// - 익명성 유지를 위해 다른 사람의 평가자 이름/ID나 평가 시각은 화면에 표시하지 않아요.
// - 초록은 내 별점(입력 중인 별, '내 별점' 표시)과 저장 버튼에만 써요. 다른 사람 별점은 무채색이에요.
import React, { useEffect, useState } from 'react';
import { Star } from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import {
  EVAL_LEVELS,
  MIN_REVIEWS_SHOWN,
  canEvaluateRecord,
  formatAverage,
  loadRecordEvaluations,
  saveRecordEvaluation,
  summarizeEvaluations,
} from '../lib/mvp.js';

const levelOf = score => EVAL_LEVELS.find(l => l.score === score);
const starName = score => `별 ${score}개 · ${levelOf(score)?.label ?? ''}`;

/** Five read-only stars for a rating someone left. */
function Stars({ score, mine = false, className }) {
  return (
    <span className={cn('flex items-center gap-0.5', className)} role="img" aria-label={starName(score)}>
      {EVAL_LEVELS.map(l => (
        <Star
          key={l.score}
          aria-hidden="true"
          className={cn(
            'size-4',
            l.score <= score
              ? mine ? 'fill-primary text-primary' : 'fill-foreground/80 text-foreground/80'
              : 'text-muted-foreground/30',
          )}
        />
      ))}
    </span>
  );
}

/** Star input: click or use the arrow keys. Hovering previews the score. */
function StarInput({ value, onChange, disabled }) {
  const [hover, setHover] = useState(0);
  const shown = hover || value;
  const focusable = value || 1;

  function onKeyDown(e) {
    const step = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const next = Math.min(5, Math.max(1, (value || 0) + step));
    onChange(next);
    e.currentTarget.parentElement.querySelector(`[data-score="${next}"]`)?.focus();
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <div role="radiogroup" aria-label="별점" className="flex items-center" onMouseLeave={() => setHover(0)}>
        {EVAL_LEVELS.map(l => (
          <button
            key={l.score}
            type="button"
            role="radio"
            aria-checked={value === l.score}
            aria-label={starName(l.score)}
            data-score={l.score}
            tabIndex={l.score === focusable ? 0 : -1}
            disabled={disabled}
            onClick={() => onChange(l.score)}
            onMouseEnter={() => setHover(l.score)}
            onKeyDown={onKeyDown}
            className="cursor-pointer rounded-md p-1 outline-none transition-transform hover:scale-110 focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Star
              aria-hidden="true"
              className={cn(
                'size-7 transition-colors',
                l.score <= shown ? 'fill-primary text-primary' : 'text-muted-foreground/40',
              )}
            />
          </button>
        ))}
      </div>
      <span className="min-w-16 text-sm font-medium" aria-hidden="true">
        {shown ? levelOf(shown).label : <span className="text-muted-foreground font-normal">별을 눌러 주세요</span>}
      </span>
    </div>
  );
}

export function QualitativeEvaluationCard({ detail: d, teamId, userId, isTeamMember = true, onEvaluationSaved }) {
  const [evaluations, setEvaluations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const summary = summarizeEvaluations(evaluations, userId);
  // With only one or two ratings each one points to a person, so only my own is listed.
  const othersHidden = summary.count < MIN_REVIEWS_SHOWN && summary.anonymousReviews.some(rev => !rev.isMine);
  const visibleReviews = othersHidden ? summary.anonymousReviews.filter(rev => rev.isMine) : summary.anonymousReviews;
  const canEval = canEvaluateRecord(d, userId, isTeamMember);
  const [score, setScore] = useState(summary.myEvaluation?.score || 0);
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
      setScore(next.myEvaluation?.score || 0);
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
      setError('별점을 골라 주세요.');
      return;
    }
    if (canEval.mode === 'CONSUMER' && !usedOutput) {
      setError('1인 기여 기록은 결과물을 사용한 팀원만 평가할 수 있어요.');
      return;
    }
    setSaving(true);
    try {
      const nextList = await saveRecordEvaluation(teamId, d.contributionId, userId, {
        score,
        comment,
        usedOutput: canEval.mode === 'CONSUMER' ? usedOutput : false,
      });
      setEvaluations(nextList);
      toast.success(summary.myEvaluation ? '별점을 수정했어요.' : '별점을 남겼어요.');
      onEvaluationSaved?.();
    } catch (e) { setError(e.message); } finally { setSaving(false); }
  }

  return (
    <Card className="gap-4" data-slot="qualitative-evaluation">
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2">
            기여는 어땠나요
            <Badge variant="secondary" className="font-normal">익명</Badge>
          </CardTitle>
          {summary.count > 0 && (
            <span className="flex items-center gap-1.5 text-sm tabular-nums" aria-label={`평균 ${formatAverage(summary.average)}점, ${summary.count}명`}>
              <Star aria-hidden="true" className="size-4 fill-foreground/80 text-foreground/80" />
              <span className="font-semibold">{formatAverage(summary.average)}</span>
              <span className="text-muted-foreground">· {summary.count}명</span>
            </span>
          )}
        </div>
      </CardHeader>

      <CardContent className="grid gap-4">
        {loading ? <p role="status" className="text-sm text-muted-foreground">별점을 불러오는 중이에요.</p> : summary.count > 0 && (
          <div className="grid gap-2">
            {visibleReviews.length > 0 && (
              <ul className="grid gap-2">
                {visibleReviews.map(rev => (
                  <li key={rev.id} className="grid gap-1.5 rounded-md border px-3 py-2.5 text-sm">
                    <div className="flex flex-wrap items-center gap-2">
                      <Stars score={rev.score} mine={rev.isMine} />
                      {rev.isMine && (
                        <Badge variant="outline" className="border-primary/40 bg-primary-soft text-primary">내 별점</Badge>
                      )}
                      {rev.usedOutput && <Badge variant="secondary">결과물 사용</Badge>}
                    </div>
                    {rev.comment && <p className="text-muted-foreground leading-relaxed">{rev.comment}</p>}
                  </li>
                ))}
              </ul>
            )}
            {othersHidden && (
              <p className="text-xs text-muted-foreground">다른 팀원의 별점은 {MIN_REVIEWS_SHOWN}개부터 보여요.</p>
            )}
          </div>
        )}

        {error && !canEval.allowed && <p role="alert">{error}</p>}

        {canEval.allowed ? (
          <>
            {summary.count > 0 && <Separator />}
            <form className="grid gap-3" onSubmit={handleSubmit}>
              {canEval.mode === 'CONSUMER' && (
                <label className="flex cursor-pointer items-center gap-2 text-sm">
                  <Checkbox checked={usedOutput} onCheckedChange={v => { setUsedOutput(v === true); setError(''); }} />
                  <span>이 작업의 결과물을 실제로 사용했어요</span>
                </label>
              )}
              <StarInput value={score} disabled={loading} onChange={v => { setScore(v); setError(''); }} />
              <Label htmlFor="qual-eval-comment" className="sr-only">한 줄 의견</Label>
              <Textarea
                id="qual-eval-comment"
                rows={2}
                maxLength={500}
                value={comment}
                onChange={e => setComment(e.target.value)}
                placeholder="한 줄 의견 (선택)"
              />
              {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
              <div className="flex justify-end">
                <Button type="submit" disabled={saving || loading} size="sm" className="cursor-pointer">
                  {summary.myEvaluation ? '별점 수정' : '별점 남기기'}
                </Button>
              </div>
            </form>
          </>
        ) : (
          <p className="text-sm text-muted-foreground">{canEval.reason}</p>
        )}
      </CardContent>
    </Card>
  );
}
