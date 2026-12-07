import { describe, expect, it } from 'vitest';
import { workspaceSchema, organizationSchema } from '@/features/workspace/schemas';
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
});
