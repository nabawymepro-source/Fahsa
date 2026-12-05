import type { Session } from '@supabase/supabase-js';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

import { isDemo, supabase } from './supabase';

type Ctx = {
  signedIn: boolean;
  ready: boolean;
  sendCode: (phoneE164: string) => Promise<void>;
  verifyCode: (phoneE164: string, code: string) => Promise<void>;
  signOut: () => Promise<void>;
};

const SessionContext = createContext<Ctx | null>(null);

/** Egyptian mobile → E.164. Accepts "01012345678", "1012345678", "+201012345678". */
export function toE164(raw: string): string | null {
  const d = raw.replace(/[^\d+]/g, '').replace(/^\+?20/, '').replace(/^0/, '');
  return /^1[0125]\d{8}$/.test(d) ? `+20${d}` : null;
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [demoSignedIn, setDemoSignedIn] = useState(false);
  const [ready, setReady] = useState(isDemo);

  useEffect(() => {
    if (isDemo) return;
    supabase!.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setReady(true);
    });
    const { data: sub } = supabase!.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => sub.subscription.unsubscribe();
  }, []);

  const value: Ctx = {
    ready,
    signedIn: isDemo ? demoSignedIn : !!session,
    async sendCode(phone) {
      if (isDemo) return;
      const { error } = await supabase!.auth.signInWithOtp({ phone });
      if (error) throw new Error('مقدرناش نبعت الكود. اتأكد من الرقم وجرّب تاني.');
    },
    async verifyCode(phone, code) {
      if (isDemo) {
        if (code.length !== 6) throw new Error('الكود ٦ أرقام.');
        setDemoSignedIn(true);
        return;
      }
      const { error } = await supabase!.auth.verifyOtp({ phone, token: code, type: 'sms' });
      if (error) throw new Error('الكود غلط أو خلصت مدته.');
    },
    async signOut() {
      if (isDemo) setDemoSignedIn(false);
      else await supabase!.auth.signOut();
    },
  };

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession() {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error('useSession outside SessionProvider');
  return ctx;
}
