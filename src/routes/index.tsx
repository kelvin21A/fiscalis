import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { useEffect } from 'react';
import { PublicWorkspace } from '@/features/workspace/workspace-view';
import { pageHead } from '@/features/workspace/metadata';
import { supabase } from '@/integrations/supabase/client';
export const Route = createFileRoute('/')({ head: () => pageHead('Visão geral', 'Fiscalis: gestão de empresas e documentos fiscais para escritórios contábeis brasileiros.'), component: Index });
function Index() {
  const navigate = useNavigate();
  useEffect(() => { void supabase.auth.getUser().then(({ data }) => { if (data.user) void navigate({ to: '/dashboard', replace: true }); }); }, [navigate]);
  return <PublicWorkspace />;
}
