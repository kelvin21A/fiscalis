import { createServerFn } from '@tanstack/react-start';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { workspaceSchema, organizationSchema, workspaceSelectionSchema, profileSchema, establishmentLocationSchema } from './schemas';

export const loadWorkspace = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth]).inputValidator(workspaceSelectionSchema).handler(async ({ data, context }) => {
  const db = context.supabase;
  const { data: profile, error: profileError } = await db.from('profiles').select('display_name').eq('id', context.userId).single();
  if (profileError) throw new Error('Não foi possível carregar seu perfil.');
  const displayName = profile.display_name;
  const { data: workspaces, error } = await db.from('tenants').select('id,name,kind').order('created_at');
  if (error) throw new Error('Não foi possível carregar seus ambientes.');
  const selected = workspaces?.find((w) => w.id === data.tenantId) ?? workspaces?.[0] ?? null;
  if (!selected) return { workspaces: workspaces ?? [], selected: null, organizations: [], documents: [], tasks: [], audit: [], productCount: 0, serviceCount: 0, establishmentCount: 0, userEmail: String(context.claims['email'] ?? ''), displayName };
  const [organizations, documents, tasks, audit, products, services, establishments] = await Promise.all([
    db.from('client_organizations').select('id,legal_name,trade_name,status,created_at,establishments(id,cnpj,name,state_code)').eq('tenant_id', selected.id).order('created_at', { ascending: false }),
    db.from('fiscal_documents').select('id,tenant_id,organization_id,establishment_id,original_filename,document_type,status,created_at').eq('tenant_id', selected.id).order('created_at', { ascending: false }).limit(8),
    db.from('processing_tasks').select('id,task_type,status,created_at').eq('tenant_id', selected.id).order('created_at', { ascending: false }).limit(8),
    db.from('audit_events').select('id,action,entity_type,created_at').eq('tenant_id', selected.id).order('created_at', { ascending: false }).limit(12),
    db.from('products').select('id', { count: 'exact', head: true }).eq('tenant_id', selected.id),
    db.from('services').select('id', { count: 'exact', head: true }).eq('tenant_id', selected.id),
    db.from('establishments').select('id', { count: 'exact', head: true }).eq('tenant_id', selected.id),
  ]);
  if ([organizations, documents, tasks, audit, products, services, establishments].some((r) => r.error)) throw new Error('Não foi possível carregar os dados do ambiente.');
  return { workspaces: workspaces ?? [], selected, organizations: organizations.data ?? [], documents: documents.data ?? [], tasks: tasks.data ?? [], audit: audit.data ?? [], productCount: products.count ?? 0, serviceCount: services.count ?? 0, establishmentCount: establishments.count ?? 0, userEmail: String(context.claims['email'] ?? ''), displayName };
});
export const createWorkspace = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(workspaceSchema).handler(async ({ data, context }) => {
  const result = await context.supabase.rpc('create_workspace', { workspace_name: data.name, workspace_type: data.kind });
  if (result.error) throw new Error('Não foi possível criar o ambiente.');
  return result.data;
});
export const createOrganization = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(organizationSchema).handler(async ({ data, context }) => {
  const result = await context.supabase.rpc('register_company_with_cnpj', { t: data.tenantId, legal_name: data.legalName, trade_name: data.tradeName, cnpj: data.cnpj });
  if (result.error) throw new Error('Não foi possível cadastrar a empresa. Verifique sua permissão no ambiente.');
  return result.data;
});
export const updateMainEstablishmentLocation = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(establishmentLocationSchema).handler(async ({ data, context }) => {
  const result = await context.supabase.from('establishments').update({ state_code: data.stateCode, municipality_code: data.municipalityCode }).eq('tenant_id', data.tenantId).eq('organization_id', data.organizationId).eq('cnpj', data.cnpj).select('id').single();
  if (result.error) throw new Error('A empresa foi criada, mas não foi possível salvar UF e município da matriz. Revise o cadastro fiscal antes de apurar.');
  return result.data.id;
});
export const updateProfile = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(profileSchema).handler(async ({ data, context }) => {
  const result = await context.supabase.from('profiles').update({ display_name: data.displayName }).eq('id', context.userId).select('display_name').single();
  if (result.error) throw new Error('Não foi possível atualizar seu perfil.');
  return result.data;
});
