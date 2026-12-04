import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { loadTeamEvaluations } from '../lib/mvp.js';

export function useTeamEvaluations(teamId, version) {
  const [evaluations, setEvaluations] = useState({});
  useEffect(() => {
    let active = true;
    setEvaluations({});
    if (teamId) loadTeamEvaluations(teamId).then(data => {
      if (active) setEvaluations(data);
    }).catch(e => { if (active) toast.error(`정성평가를 불러오지 못했어요: ${e.message}`); });
    return () => { active = false; };
  }, [teamId, version]);
  return evaluations;
}
