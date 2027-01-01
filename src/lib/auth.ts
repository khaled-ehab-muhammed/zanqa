import { supabase } from './supabase';

/** Where email links send people back to: this page, without the hash or query string. */
export const appUrl = () => location.origin + location.pathname;

export type SignUpResult = 'confirm' | 'exists' | 'signedin';

export async function signUp(email: string, password: string, name: string, invite?: string): Promise<SignUpResult> {
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { display_name: name, invite }, emailRedirectTo: appUrl() },
  });
  if (error) throw new Error(error.message);
  // With "Confirm email" on, Supabase answers an already-registered address with a user that has no identities.
  if (data.user && data.user.identities && data.user.identities.length === 0) return 'exists';
  return data.session ? 'signedin' : 'confirm';
}

export async function signIn(email: string, password: string): Promise<void> {
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw new Error(error.message);
}

export async function confirmEmail(tokenHash: string): Promise<void> {
  const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type: 'email' });
  if (error) throw new Error(error.message);
}

export async function resendConfirmation(email: string): Promise<void> {
  const { error } = await supabase.auth.resend({ type: 'signup', email, options: { emailRedirectTo: appUrl() } });
  if (error) throw new Error(error.message);
}

export async function sendPasswordReset(email: string): Promise<void> {
  const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: appUrl() });
  if (error) throw new Error(error.message);
}

export async function setNewPassword(password: string): Promise<void> {
  const { error } = await supabase.auth.updateUser({ password });
  if (error) throw new Error(error.message);
}

/** Checks the current password first, so an unlocked phone is not enough to take the account over. */
export async function changePassword(email: string, current: string, next: string): Promise<void> {
  await signIn(email, current);
  await setNewPassword(next);
}

export async function signOut(): Promise<void> {
  await supabase.auth.signOut({ scope: 'local' }); // this device only
}
