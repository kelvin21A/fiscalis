import { z } from 'zod';
export const workspaceSchema = z.object({ name: z.string().trim().min(2).max(120), kind: z.enum(['accounting_office', 'company']) });
export const organizationSchema = z.object({ tenantId: z.string().uuid(), legalName: z.string().trim().min(2).max(200), tradeName: z.string().trim().max(200) });
export const workspaceSelectionSchema = z.object({ tenantId: z.string().uuid().nullable() });
export const profileSchema = z.object({ displayName: z.string().trim().max(120) });
