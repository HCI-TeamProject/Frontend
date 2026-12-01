// Login and signup. Wide screens: the form on one side and a decorative green
// panel on the other. Narrow screens: the form is a card floating over a
// full-screen green backdrop of outlined type.
import React, { useState } from 'react';
import { ArrowRight, Eye, EyeOff, Loader2, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { api, setToken } from '../lib/api.js';
import { BrandMark } from '../components/common.jsx';
import { AuthPanel } from '../components/AuthPanel.jsx';
import { TypeBackdrop } from '../components/TypeBackdrop.jsx';

const DEMO = { email: 'noclick.heejun@moa.local', password: 'DemoTeam!2026' };
// The server accepts addresses like a@b at login, so only signup asks for a domain dot.
const LOGIN_EMAIL = /^[^\s@]+@[^\s@]+$/;
const SIGNUP_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Returns {field: message} for every field that would be rejected.
export function authErrors({ name, email, password }, signup) {
  const errors = {};
  if (signup && !name.trim()) errors.name = '이름을 입력해주세요.';
  else if (signup && name.trim().length > 30) errors.name = '이름은 30자 이내로 입력해주세요.';
  if (!email.trim()) errors.email = '이메일을 입력해주세요.';
  else if (!(signup ? SIGNUP_EMAIL : LOGIN_EMAIL).test(email.trim())) errors.email = '이메일 형식이 올바르지 않아요. 예: name@example.com';
  else if (email.trim().length > 100) errors.email = '이메일은 100자 이내로 입력해주세요.';
  if (!password) errors.password = '비밀번호를 입력해주세요.';
  else if (signup && password.length < 8) errors.password = '비밀번호는 8자 이상이어야 해요.';
  else if (password.length > 64) errors.password = '비밀번호는 64자 이내로 입력해주세요.';
  return errors;
}

// Label, input and its inline error, wired together for screen readers.
// `end` is a control drawn inside the input's right edge.
function Field({ id, label, error, end, ...input }) {
  return (
    <div className="grid gap-2">
      <Label htmlFor={id}>{label}</Label>
      <div className="relative">
        <Input id={id} name={id} className={end ? 'h-11 pr-11' : 'h-11'} aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined} {...input} />
        {end}
      </div>
      {error && <p id={`${id}-error`} className="text-destructive text-sm">{error}</p>}
    </div>
  );
}

export function Auth({ onLogin, notify }) {
  const [signup, setSignup] = useState(false);
  const [reveal, setReveal] = useState(false);
  const [busy, setBusy] = useState(false);
  const [values, setValues] = useState({ name: '', email: '', password: '' });
  const [errors, setErrors] = useState({});

  const set = field => e => {
    const value = e.target.value;
    setValues(v => ({ ...v, [field]: value }));
    setErrors(er => ({ ...er, [field]: undefined }));
  };

  async function login(email, password) {
    const result = await api('/auth/login', { method: 'POST', body: { email, password } });
    setToken(result.accessToken);
    onLogin();
  }

  async function submit(e) {
    e.preventDefault();
    const found = authErrors(values, signup);
    setErrors(found);
    if (Object.keys(found).length) return;
    const email = values.email.trim();
    setBusy(true);
    try {
      if (signup) await api('/auth/signup', { method: 'POST', body: { name: values.name.trim(), email, password: values.password } });
      await login(email, values.password);
    } catch (err) {
      notify(err.message, true);
    } finally {
      setBusy(false);
    }
  }

  async function demo() {
    setBusy(true);
    try {
      await login(DEMO.email, DEMO.password);
    } catch {
      notify('체험 계정을 불러오지 못했어요. 새 계정으로 가입하거나 실행 상태를 확인해주세요.', true);
    } finally {
      setBusy(false);
    }
  }

  function setMode(mode) {
    setSignup(mode === 'signup');
    setErrors({});
  }

  return (
    <div className="relative grid min-h-svh overflow-hidden p-4 md:grid-cols-2 md:bg-card md:p-0">
      {/* The backdrop sets its own display, so a wrapper hides it on wide screens. */}
      <div className="absolute inset-0 [--type-bg:var(--primary)] [--type-opacity:0.6] [--type-stroke:var(--primary-foreground)] md:hidden"><TypeBackdrop /></div>
      <AuthPanel className="hidden md:grid" />
      <main className="bg-card relative z-10 m-auto flex w-full max-w-sm flex-col rounded-xl border shadow-xl md:m-0 md:max-w-none md:rounded-none md:border-0 md:shadow-none">
        <div className="flex items-center gap-2 px-6 pt-6 text-primary md:gap-2.5 md:px-8 md:pt-8 md:[&_svg]:size-8">
          <BrandMark />
          <span className="text-base font-semibold text-foreground md:text-2xl md:font-bold md:tracking-tight">모아</span>
        </div>

        <div className="flex flex-1 items-center justify-center p-6 md:py-10">
          <div className="grid w-full max-w-sm gap-6">
            {/* The tabs say which form this is, so the heading is for screen readers. */}
            <h1 className="sr-only">{signup ? '회원가입' : '로그인'}</h1>
            <Tabs value={signup ? 'signup' : 'login'} onValueChange={setMode}>
              <TabsList className="w-full group-data-[orientation=horizontal]/tabs:h-10">
                <TabsTrigger value="login">로그인</TabsTrigger>
                <TabsTrigger value="signup">회원가입</TabsTrigger>
              </TabsList>
            </Tabs>

            <form onSubmit={submit} noValidate className="grid gap-4">
              {signup && <Field id="name" label="이름" autoComplete="name" placeholder="팀원에게 보여줄 이름"
                value={values.name} onChange={set('name')} error={errors.name} />}
              <Field id="email" label="이메일" type="email" autoComplete="email" placeholder="name@example.com"
                value={values.email} onChange={set('email')} error={errors.email} />
              <Field id="password" label="비밀번호" type={reveal ? 'text' : 'password'}
                autoComplete={signup ? 'new-password' : 'current-password'}
                placeholder={signup ? '8자 이상 입력하세요' : '비밀번호를 입력하세요'}
                value={values.password} onChange={set('password')} error={errors.password}
                end={
                  <button type="button" aria-label={reveal ? '비밀번호 숨기기' : '비밀번호 보기'} aria-pressed={reveal}
                    onClick={() => setReveal(r => !r)}
                    className="text-muted-foreground hover:text-foreground focus-visible:ring-ring/50 absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-md outline-none focus-visible:ring-[3px]">
                    {reveal ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                  </button>
                } />
              <Button type="submit" size="lg" className="h-11 w-full" disabled={busy} aria-busy={busy || undefined}>
                {busy && <Loader2 className="animate-spin" />}
                {signup ? '가입하고 시작하기' : '로그인'}
              </Button>
            </form>

            {import.meta.env.VITE_ENABLE_DEMO !== 'false' && (
              <button type="button" disabled={busy} onClick={demo}
                className="bg-card hover:bg-accent focus-visible:ring-ring/50 flex w-full items-center gap-3 rounded-xl border p-3 text-left transition-[background-color,scale] outline-none focus-visible:ring-[3px] active:scale-[0.99] disabled:pointer-events-none disabled:opacity-50">
                <span className="bg-muted text-muted-foreground flex size-9 shrink-0 items-center justify-center rounded-lg">
                  <Users className="size-4" />
                </span>
                <span className="grid flex-1 gap-0.5">
                  <span className="text-sm font-medium">체험 팀으로 둘러보기</span>
                  <span className="text-muted-foreground text-xs">가입 없이 가상의 팀으로 바로 시작해요.</span>
                </span>
                <ArrowRight className="size-4 shrink-0" />
              </button>
            )}

            {/* Login is one field shorter than signup. This holds the missing
                field's room below the form (label, gap, input, minus the
                difference between the two grid gaps), so the centred block
                keeps one height and the tabs stay under the pointer when
                the mode changes. Not in the card on narrow screens, where
                the empty room would read as a lopsided margin and a touch
                screen has no pointer resting on the tabs. */}
            {!signup && (
              <div aria-hidden="true" className="invisible -mt-2 hidden gap-2 md:grid">
                <div className="text-sm leading-none">이름</div>
                <div className="h-11" />
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
