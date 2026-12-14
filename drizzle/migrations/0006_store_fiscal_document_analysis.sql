CREATE OR REPLACE FUNCTION public.store_fiscal_document(
  p_document jsonb,
  p_items jsonb
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_document_id uuid := (p_document->>'id')::uuid;
  v_tenant_id uuid := (p_document->>'tenant_id')::uuid;
  v_organization_id uuid := (p_document->>'organization_id')::uuid;
  v_establishment_id uuid := (p_document->>'establishment_id')::uuid;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;
  IF p_document IS NULL OR jsonb_typeof(p_document) <> 'object' OR jsonb_typeof(p_items) <> 'array' THEN
    RAISE EXCEPTION 'Invalid fiscal document payload';
  END IF;
  IF NOT public.can_access_organization(v_tenant_id, v_organization_id, true) THEN
    RAISE EXCEPTION 'Organization access denied';
  END IF;
  IF NOT EXISTS (
    SELECT 1
    FROM public.establishments AS e
    WHERE e.tenant_id = v_tenant_id
      AND e.organization_id = v_organization_id
      AND e.id = v_establishment_id
  ) THEN
    RAISE EXCEPTION 'Establishment outside organization scope';
  END IF;

  INSERT INTO public.fiscal_documents (
    id, tenant_id, organization_id, establishment_id,
    document_type, access_key, document_number, issued_at,
    original_filename, storage_path, sha256, status, uploaded_by,
    model, series, operation_type, nature_of_operation, protocol_number,
    issuer_document, issuer_name, recipient_document, recipient_name,
    total_products, total_discount, total_freight, total_insurance,
    total_other_expenses, total_icms_base, total_icms,
    total_icms_st_base, total_icms_st, total_ipi, total_pis,
    total_cofins, total_issqn, total_invoice,
    consistency, parser_version, parsed_at
  ) VALUES (
    v_document_id, v_tenant_id, v_organization_id, v_establishment_id,
    p_document->>'document_type', p_document->>'access_key', p_document->>'document_number',
    (p_document->>'issued_at')::timestamptz,
    p_document->>'original_filename', p_document->>'storage_path', p_document->>'sha256',
    'uploaded', auth.uid(),
    p_document->>'model', p_document->>'series', p_document->>'operation_type',
    p_document->>'nature_of_operation', p_document->>'protocol_number',
    p_document->>'issuer_document', p_document->>'issuer_name',
    p_document->>'recipient_document', p_document->>'recipient_name',
    (p_document->>'total_products')::numeric,
    (p_document->>'total_discount')::numeric,
    (p_document->>'total_freight')::numeric,
    (p_document->>'total_insurance')::numeric,
    (p_document->>'total_other_expenses')::numeric,
    (p_document->>'total_icms_base')::numeric,
    (p_document->>'total_icms')::numeric,
    (p_document->>'total_icms_st_base')::numeric,
    (p_document->>'total_icms_st')::numeric,
    (p_document->>'total_ipi')::numeric,
    (p_document->>'total_pis')::numeric,
    (p_document->>'total_cofins')::numeric,
    (p_document->>'total_issqn')::numeric,
    (p_document->>'total_invoice')::numeric,
    p_document->'consistency', p_document->>'parser_version', now()
  );

  INSERT INTO public.fiscal_document_items (
    tenant_id, organization_id, establishment_id, document_id,
    item_number, product_code, description, ncm, cest, cfop, unit, quantity,
    gross_amount, discount_amount, freight_amount, insurance_amount, other_expenses_amount
  )
  SELECT
    v_tenant_id, v_organization_id, v_establishment_id, v_document_id,
    x.item_number, x.product_code, x.description, x.ncm, x.cest, x.cfop, x.unit,
    x.quantity::numeric, x.gross_amount::numeric, x.discount_amount::numeric,
    x.freight_amount::numeric, x.insurance_amount::numeric, x.other_expenses_amount::numeric
  FROM jsonb_to_recordset(p_items) AS x(
    item_number integer, product_code text, description text, ncm text, cest text,
    cfop text, unit text, quantity text, gross_amount text, discount_amount text,
    freight_amount text, insurance_amount text, other_expenses_amount text
  );

  INSERT INTO public.fiscal_document_taxes (
    tenant_id, organization_id, establishment_id, document_id, item_id,
    tax_code, cst_csosn, origin, tax_base, rate_percent, tax_amount
  )
  SELECT
    v_tenant_id, v_organization_id, v_establishment_id, v_document_id, i.id,
    t.tax_code, t.cst_csosn, t.origin, t.tax_base::numeric,
    COALESCE(t.rate_percent::numeric, 0), t.tax_amount::numeric
  FROM jsonb_to_recordset(p_items) AS x(item_number integer, taxes jsonb)
  JOIN public.fiscal_document_items AS i
    ON i.tenant_id = v_tenant_id
    AND i.organization_id = v_organization_id
    AND i.document_id = v_document_id
    AND i.item_number = x.item_number
  CROSS JOIN LATERAL jsonb_to_recordset(x.taxes) AS t(
    tax_code text, cst_csosn text, origin text, tax_base text, rate_percent text, tax_amount text
  );

  RETURN v_document_id;
END;
$$;

REVOKE ALL ON FUNCTION public.store_fiscal_document(jsonb, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.store_fiscal_document(jsonb, jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.store_fiscal_document(jsonb, jsonb) TO service_role;