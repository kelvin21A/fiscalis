CREATE OR REPLACE FUNCTION public.register_company_with_cnpj(t uuid, legal_name text, trade_name text, cnpj text) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE organization_uuid uuid;
BEGIN
 IF auth.uid() IS NULL OR NOT public.is_workspace_member($1,true) THEN RAISE EXCEPTION 'Sem permissão para cadastrar empresa'; END IF;
 IF $2 IS NULL OR length(trim($2)) NOT BETWEEN 2 AND 200 OR length(trim(coalesce($3,'')))>200 OR NOT coalesce(public.valid_cnpj($4),false) THEN RAISE EXCEPTION 'Confira a razão social e o CNPJ'; END IF;
 IF EXISTS (SELECT 1 FROM public.establishments AS establishment WHERE establishment.tenant_id=$1 AND establishment.cnpj=upper(regexp_replace(trim($4),'[./[:space:]-]','','g'))) THEN RAISE EXCEPTION 'CNPJ já cadastrado neste ambiente'; END IF;
 INSERT INTO public.client_organizations(tenant_id,legal_name,trade_name) VALUES($1,trim($2),nullif(trim($3),'')) RETURNING id INTO organization_uuid;
 INSERT INTO public.establishments(tenant_id,organization_id,name,cnpj) VALUES($1,organization_uuid,trim($2),$4);
 RETURN organization_uuid;
END $$;
REVOKE ALL ON FUNCTION public.register_company_with_cnpj(uuid,text,text,text) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.register_company_with_cnpj(uuid,text,text,text) TO authenticated;