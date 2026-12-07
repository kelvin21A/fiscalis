import { createFileRoute, Link } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Brand } from '@/features/workspace/workspace-view';
import { pageHead } from '@/features/workspace/metadata';
export const Route = createFileRoute('/reset-password')({ head: () => pageHead('Redefinir senha', 'Redefina com segurança a senha da sua conta Fiscalis.'), component: ResetPassword });
function ResetPassword() {
  const [valid, setValid] = useState(false); const [busy, setBusy] = useState(false); const [done, setDone] = useState(false); const [error, setError] = useState('');
  useEffect(() => { const hash = new URLSearchParams(window.location.hash.slice(1)); const recovery = hash.get('type') === 'recovery'; if (recovery) void supabase.auth.getUser().then(({ data }) => setValid(Boolean(data.user))); const { data } = supabase.auth.onAuthStateChange((event) => { if (event === 'PASSWORD_RECOVERY') setValid(true); }); return () => data.subscription.unsubscribe(); }, []);
  return <main className="auth-page"><div className="auth-panel"><Brand /><h1>Redefinir senha</h1>{done ? <><p role="status">Senha atualizada com sucesso.</p><Button asChild className="mt-5"><Link to="/dashboard">Acessar ambiente</Link></Button></> : valid ? <form className="form-stack mt-6" onSubmit={async (e) => { e.preventDefault(); const form = new FormData(e.currentTarget); const password = String(form.get('password')); if (password !== form.get('confirm')) { setError('As senhas não coincidem.'); return; } setBusy(true); const result = await supabase.auth.updateUser({ password }); setBusy(false); if (result.error) setError('Não foi possível atualizar a senha. Solicite um novo link.'); else setDone(true); }}><label>Nova senha<Input name="password" type="password" required minLength={8} autoComplete="new-password" /></label><label>Confirmar nova senha<Input name="confirm" type="password" required minLength={8} autoComplete="new-password" /></label>{error && <p role="alert" className="text-destructive">{error}</p>}<Button disabled={busy}>{busy ? 'Salvando…' : 'Salvar nova senha'}</Button></form> : <><p>Abra o link de recuperação recebido por e-mail. Se ele expirou, solicite outro.</p><Button asChild className="mt-6" variant="outline"><Link to="/auth">Voltar ao acesso</Link></Button></>}</div></main>;
}
