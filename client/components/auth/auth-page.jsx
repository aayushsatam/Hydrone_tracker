'use client';

import { ErrorNote } from '@/components/shared';
import { checkForm } from '@/lib/validate';
import { useEffect, useId, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowRight, Briefcase, Eye, EyeOff, Loader2, UserRound } from 'lucide-react';
import { BrandLoader } from '@/components/brand/loader';
import { Logo } from '@/components/brand/logo';
import { api } from '@/lib/api';
import { PORTALS } from '@/lib/portal';
import { cn } from '@/lib/utils';

// Set only by `npm run demo`.
const DEMO_PASSWORD = process.env.NEXT_PUBLIC_DEMO_PASSWORD;
const DEMO_EMAIL = { boss: 'boss@demo.test', employee: 'member@demo.test' };

const ROLES = [
  { key: 'boss', icon: Briefcase },
  { key: 'employee', icon: UserRound },
];
const DISPLAY = 'font-[family-name:var(--font-display)]';
const REMEMBER = 'tracker-last-section';
const isPortal = (value) => Object.hasOwn(PORTALS, value ?? '');

function Input({ trailing, className, ...props }) {
  const id = useId();
  return (
    <label htmlFor={id} className="relative block">
      <input
        id={id}
        {...props}
        className={cn(
          'h-[50px] w-full rounded-full border border-white/15 bg-white/[0.05] px-5 pr-12 text-[15px] text-white transition outline-none',
          'placeholder:text-white/50! hover:border-white/30',
          'focus:border-[#6f8cff] focus:bg-white/[0.11] focus:ring-4 focus:ring-[#2f6bff]/25',
          'autofill:shadow-[inset_0_0_0_100px_#14286b] autofill:[-webkit-text-fill-color:white]',
          className,
        )}
      />
      {trailing}
    </label>
  );
}

export function AuthPage() {
  const router = useRouter();
  const params = useSearchParams();
  const asParam = params.get('as');
  const [portal, setPortal] = useState(isPortal(asParam) ? asParam : 'boss');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [leaving, setLeaving] = useState(false);

  // Come back to the section the person used last time.
  useEffect(() => {
    if (isPortal(asParam)) return;
    const last = localStorage.getItem(REMEMBER);
    if (isPortal(last)) setPortal(last);
  }, [asParam]);

  function choose(key) {
    setPortal(key);
    setError('');
    localStorage.setItem(REMEMBER, key);
  }

  async function signIn(body) {
    setBusy(true);
    setError('');
    try {
      await api('/auth/login', { method: 'POST', body, portal });
      localStorage.setItem(REMEMBER, portal);
      // A short branded moment, then straight into the app, which shows the same
      // loader until its data arrives. So it feels like one continuous animation.
      setLeaving(true);
      await new Promise((resolve) => setTimeout(resolve, 650));
      router.replace(`/${portal}`);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  const submit = (event) => {
    event.preventDefault();
    if (!checkForm(event.currentTarget)) return;
    signIn(Object.fromEntries(new FormData(event.currentTarget)));
  };

  const index = ROLES.findIndex((r) => r.key === portal);

  return (
    <main className="h-dvh w-full overflow-hidden bg-[radial-gradient(70%_80%_at_30%_40%,#0b2a73,#050f2e_60%,#02071a)] p-0 text-foreground sm:p-5">
      {leaving && <BrandLoader overlay message="Signing you in" />}

      {/* The dark frame around the whole screen. */}
      <div className="h-full w-full rounded-none bg-[#030b22]/80 p-0 sm:rounded-[2.5rem] sm:p-3 sm:shadow-[0_0_60px_-10px_rgba(47,107,255,0.45)] sm:ring-1 sm:ring-[#2f6bff]/35">
        <div className="relative flex h-full w-full flex-col overflow-x-hidden overflow-y-auto bg-[#00091d] sm:rounded-[1.9rem] sm:ring-1 sm:ring-[#2f6bff]/20 lg:flex-row lg:overflow-hidden">
          {/* Top left: the brand and tagline. */}
          <div className="relative z-10 px-5 pt-5 lg:absolute lg:top-7 lg:left-8 lg:p-0">
            <Logo
              markClassName="size-9 lg:size-11 drop-shadow-[0_0_12px_rgba(90,140,255,0.8)] brightness-[1.6]"
              nameClassName={cn(DISPLAY, 'text-xl text-white')}
            />
            <h2
              className={cn(
                DISPLAY,
                'mt-3 text-[1.65rem] sm:text-[2rem] lg:mt-4 lg:text-[clamp(1.9rem,4.4vh,2.8rem)] leading-[1.1] font-semibold tracking-[-0.03em] text-white',
              )}
              style={{ animation: 'rise-in 0.8s ease-out both' }}
            >
              Assign it. Sign it.
              <br />
              <span className="text-[#5f8bff]">Deliver it.</span>
            </h2>
          </div>

          <p className="pointer-events-none absolute bottom-4 left-8 z-10 hidden text-xs text-white/40 lg:block">
            Hydrone Project Tracker © 2026
          </p>

          {/* The artwork: a banner on phones (the whole drone shows), the full panel on desktop. */}
          <div className="pointer-events-none relative aspect-[1.5/1] w-full shrink-0 overflow-hidden [mask-image:linear-gradient(to_bottom,black_72%,transparent)] lg:absolute lg:inset-0 lg:aspect-auto lg:[mask-image:none]">
            <img
              src="/hero-drone.jpg"
              alt="A glowing low-poly drone"
              draggable={false}
              decoding="async"
              className="block h-full w-[156%] max-w-none object-cover object-[0%_55%] lg:w-full lg:object-left"
            />
          </div>

          <section
            className="relative hidden min-h-0 flex-1 lg:block"
            aria-hidden="true"
          />

          {/* Right: the card, floating on the artwork. */}
          <section className="relative z-10 -mt-6 flex w-full flex-1 items-center justify-center p-4 sm:p-6 lg:mt-0 lg:w-[min(44%,560px)] lg:flex-none lg:shrink-0 lg:p-5">
            <div
              className="flex w-full max-w-[400px] flex-col rounded-[1.75rem] border border-white/[0.14] bg-white/[0.04] px-6 py-7 text-white shadow-[0_30px_80px_-20px_rgba(0,0,0,0.6),inset_0_1px_0_rgba(255,255,255,0.14)] backdrop-blur-xl sm:px-9"
              style={{ animation: 'rise-in 0.7s ease-out both' }}
            >
              <div className="flex flex-1 flex-col justify-center">
                <div className="text-center">
                  <h1
                    className={cn(
                      DISPLAY,
                      'text-[2.1rem] leading-[1.1] font-semibold tracking-[-0.03em]',
                    )}
                  >
                    Welcome back
                  </h1>
                  <p className="mt-2 text-base text-white/65">Sign in to continue</p>
                </div>

                <div className="mx-auto mt-6 w-full">
                  {/* Section selector */}
                  <div
                    role="tablist"
                    aria-label="Section"
                    className="relative grid grid-cols-2 rounded-full border border-white/15 bg-white/[0.06] p-1"
                  >
                    <span
                      className="pointer-events-none absolute inset-y-1 left-1 w-[calc(50%-4px)] rounded-full bg-ocean-cyan transition-transform duration-300 ease-out"
                      style={{ transform: `translateX(${index * 100}%)` }}
                    />
                    {ROLES.map(({ key, icon: Icon }) => (
                      <button
                        key={key}
                        type="button"
                        role="tab"
                        aria-selected={portal === key}
                        onClick={() => choose(key)}
                        className={cn(
                          DISPLAY,
                          'relative z-10 flex h-11 items-center justify-center gap-2 rounded-full text-[14px] font-medium transition-colors',
                          portal === key
                            ? 'text-primary-foreground'
                            : 'text-white/65 hover:text-white',
                        )}
                      >
                        <Icon className="size-[17px]" />
                        {PORTALS[key].name}
                      </button>
                    ))}
                  </div>

                  <form
                    key={portal}
                    onSubmit={submit}
                    noValidate
                    className="mt-4 space-y-3"
                  >
                    <Input
                      name="email"
                      type="email"
                      placeholder="Email address"
                      autoComplete="email"
                      required
                    />
                    <Input
                      name="password"
                      type={show ? 'text' : 'password'}
                      placeholder="Password"
                      autoComplete="current-password"
                      required
                      trailing={
                        <button
                          type="button"
                          onClick={() => setShow((v) => !v)}
                          aria-label={show ? 'Hide password' : 'Show password'}
                          className="absolute top-1/2 right-3 grid size-9 -translate-y-1/2 place-items-center rounded-full text-white/60 transition hover:bg-white/10 hover:text-white"
                        >
                          {show ? (
                            <EyeOff className="size-5" />
                          ) : (
                            <Eye className="size-5" />
                          )}
                        </button>
                      }
                    />

                    <ErrorNote error={error} />

                    <button
                      type="submit"
                      disabled={busy}
                      className={cn(
                        DISPLAY,
                        'group relative flex h-[52px] w-full items-center justify-center gap-2 overflow-hidden rounded-full bg-ocean-cyan text-[15px] font-medium tracking-wide text-primary-foreground shadow-[0_10px_34px_-8px_rgba(47,107,255,0.9)] transition hover:bg-ocean-hover active:scale-[0.99] disabled:opacity-70',
                      )}
                    >
                      {busy ? (
                        <Loader2 className="size-5 animate-spin" />
                      ) : (
                        <>
                          Sign in
                          <ArrowRight className="size-5 transition-transform group-hover:translate-x-0.5" />
                        </>
                      )}
                    </button>
                  </form>

                  {DEMO_PASSWORD && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        signIn({ email: DEMO_EMAIL[portal], password: DEMO_PASSWORD })
                      }
                      className="mt-3 h-12 w-full rounded-full border border-edge bg-hover text-[15px] font-medium text-foreground transition hover:border-brand-4/50 hover:bg-brand-3/10 disabled:opacity-60"
                    >
                      Use the sample {PORTALS[portal].name.toLowerCase()}
                    </button>
                  )}
                </div>
              </div>
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
