import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Save } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { updateProfile } from './workspace.functions';

export function ProfileForm({ displayName, email }: { displayName: string; email: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const saveProfile = useServerFn(updateProfile);
  const queryClient = useQueryClient();

  return <section className="data-section border-b border-border pb-8">
    <div className="section-head"><h2>Meu perfil</h2></div>
    <form className="form-stack max-w-md" onSubmit={async (event) => {
      event.preventDefault();
      const fields = new FormData(event.currentTarget);
      setBusy(true);
      setError('');
      try {
        await saveProfile({ data: { displayName: String(fields.get('displayName') ?? '') } });
        await queryClient.invalidateQueries({ queryKey: ['workspace'] });
        toast.success('Perfil atualizado com sucesso.');
      } catch {
        setError('Não foi possível atualizar seu perfil. Tente novamente.');
      } finally {
        setBusy(false);
      }
    }}>
      <label>Nome de exibição<Input name="displayName" defaultValue={displayName} maxLength={120} autoComplete="name" /></label>
      <label>E-mail<Input value={email} readOnly type="email" autoComplete="email" /></label>
      {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
      <Button type="submit" disabled={busy} className="self-start"><Save />{busy ? 'Salvando…' : 'Salvar perfil'}</Button>
    </form>
  </section>;
}