import { describe, expect, it } from 'vitest';
import { workspaceSchema, organizationSchema, profileSchema } from '@/features/workspace/schemas';
describe('Workspace foundation', () => {
  it('supports accounting offices as distinct workspaces without requiring a CNPJ', () => {
    expect(workspaceSchema.parse({ name: 'Escritório', kind: 'accounting_office' })).toEqual({ name: 'Escritório', kind: 'accounting_office' });
  });
  it('supports independent company workspaces without a CNPJ', () => {
    expect(workspaceSchema.parse({ name: 'Empresa', kind: 'company' }).kind).toBe('company');
  });
  it('rejects an organization without a valid workspace scope', () => {
    expect(organizationSchema.safeParse({ tenantId: '', legalName: 'Empresa', tradeName: '' }).success).toBe(false);
  });
  it('keeps profile updates separate from role assignment', () => {
    expect(profileSchema.parse({ displayName: '  Ana Silva  ', role: 'owner', id: 'other-user' })).toEqual({ displayName: 'Ana Silva' });
  });
  it('does not invent tax classifications in company registration', () => {
    expect(organizationSchema.parse({ tenantId: '313f27ee-1364-46dc-a8da-929e9a627526', legalName: 'Empresa', tradeName: '', cnpj: '11.222.333/0001-81', ncm: '00000000' })).toEqual({ tenantId: '313f27ee-1364-46dc-a8da-929e9a627526', legalName: 'Empresa', tradeName: '', cnpj: '11222333000181' });
  });
});
