import { z } from 'zod';
import { isValidCnpj, normalizeCnpj } from './cnpj';
export const workspaceSchema = z.object({ name: z.string().trim().min(2).max(120), kind: z.enum(['accounting_office', 'company']) });
export const cnpjSchema = z.string().transform(normalizeCnpj).refine(isValidCnpj, 'Informe um CNPJ válido.');
export const organizationSchema = z.object({ tenantId: z.string().uuid(), legalName: z.string().trim().min(2).max(200), tradeName: z.string().trim().max(200), cnpj: cnpjSchema });
export const establishmentLocationSchema = z.object({
  tenantId: z.string().uuid(),
  organizationId: z.string().uuid(),
  cnpj: cnpjSchema,
  stateCode: z.string().regex(/^[A-Z]{2}$/),
  municipalityCode: z.string().regex(/^\d{7}$/),
});
export const workspaceSelectionSchema = z.object({ tenantId: z.string().uuid().nullable() });
export const profileSchema = z.object({ displayName: z.string().trim().max(120) });
