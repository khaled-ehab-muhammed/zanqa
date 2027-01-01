import { useEffect, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { supabase } from './supabase';
import { getProfile, setAvatar, upsertProfile } from './api';
import { isAdmin } from './admin';
import { signOut } from './auth';
import { friendlyError } from './errors';
import type { Profile } from './types';

// Email links come back as "#access_token=...&type=..." (or with "error_description"). Remember that now, before
// supabase-js reads the tokens and clears the address.
const linkParams = new URLSearchParams(location.hash.slice(1));
const cameForNewPassword = linkParams.get('type') === 'recovery';
const emailLinkFailed = linkParams.has('error_description') || new URLSearchParams(location.search).has('error_description');

/** A person's name for the profile row: what they typed at sign-up, or the part of the email before "@". */
function nameFor(user: User): string {
  const typed = String(user.user_metadata?.display_name ?? '').trim();
  const fallback = (user.email ?? '').split('@')[0].trim();
  const pick = typed.length >= 2 ? typed : fallback.length >= 2 ? fallback : 'صاحبنا';
  return Array.from(pick).slice(0, 24).join('');
}

/** Who is signed in, their profile row, and whether they are an admin. */
export function useAuth() {
  const [authChecked, setAuthChecked] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [profileError, setProfileError] = useState('');
  const [recovery, setRecovery] = useState(cameForNewPassword);
  const [admin, setAdmin] = useState(false); // only decides what to show; the server checks every admin call

  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') setRecovery(true);
      const u = session?.user ?? null;
      if (u?.is_anonymous) {
        // Old guest sessions from before accounts existed: sign them out so they can register properly.
        setTimeout(() => void supabase.auth.signOut({ scope: 'local' }), 0);
        setUser(null);
      } else {
        setUser(u);
        if (!u) { setProfile(null); if (event === 'SIGNED_OUT') setRecovery(false); }
      }
      setAuthChecked(true);
      if (emailLinkFailed) history.replaceState(null, '', location.pathname);
    });
    // Safety net in case the initial event never arrives (offline start).
    const t = window.setTimeout(() => setAuthChecked(true), 4000);
    return () => { window.clearTimeout(t); sub.subscription.unsubscribe(); };
  }, []);

  // Once someone is signed in, make sure they have a profile row (the first login creates it from the sign-up name).
  const userId = user?.id;
  useEffect(() => {
    if (!user) return;
    let dead = false;
    setProfileError('');
    (async () => {
      try {
        let p = await getProfile();
        if (!p) { await upsertProfile(nameFor(user)); p = await getProfile(); }
        if (!dead) setProfile(p);
      } catch (e) {
        if (!dead) setProfileError(friendlyError(e));
      }
    })();
    return () => { dead = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  useEffect(() => {
    setAdmin(false);
    if (userId) isAdmin().then(setAdmin).catch(() => { /* not set up yet: no admin button */ });
  }, [userId]);

  async function rename(name: string) {
    await upsertProfile(name);
    setProfile(await getProfile());
  }

  async function pickAvatar(avatar: number) {
    await setAvatar(avatar);
    setProfile(await getProfile());
  }

  async function logout() {
    await signOut();
    setProfile(null);
    location.hash = '';
  }

  return {
    authChecked, user, profile, profileError, admin, recovery, emailLinkFailed,
    endRecovery: () => setRecovery(false), rename, pickAvatar, logout,
  };
}
