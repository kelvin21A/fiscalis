CREATE OR REPLACE FUNCTION public.valid_cnpj(value text) RETURNS boolean LANGUAGE plpgsql IMMUTABLE SET search_path = public AS $$
DECLARE v text := upper(regexp_replace(trim(value), '[./[:space:]-]', '', 'g')); base text; total integer; weight integer; rem integer; dv text := ''; i integer; step integer;
BEGIN
 IF v IS NULL OR v !~ '^[A-Z0-9]{12}[0-9]{2}$' OR v ~ '^(.)\1{13}$' THEN RETURN false; END IF;
 base := left(v, 12);
 FOR step IN 1..2 LOOP
 total := 0; weight := 2;
 FOR i IN REVERSE length(base)..1 LOOP
 total := total + (ascii(substr(base,i,1))-48)*weight;
 weight := CASE WHEN weight=9 THEN 2 ELSE weight+1 END;
 END LOOP;
 rem := total % 11;
 dv := CASE WHEN rem<2 THEN '0' ELSE (11-rem)::text END;
 base := base || dv;
 END LOOP;
 RETURN base = v;
END $$;
CREATE OR REPLACE FUNCTION public.validate_establishment_cnpj() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 NEW.cnpj := upper(regexp_replace(trim(NEW.cnpj), '[./[:space:]-]', '', 'g'));
 IF NOT public.valid_cnpj(NEW.cnpj) THEN RAISE EXCEPTION 'CNPJ inválido'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER validate_establishment_cnpj BEFORE INSERT OR UPDATE OF cnpj ON public.establishments FOR EACH ROW EXECUTE FUNCTION public.validate_establishment_cnpj();
CREATE TABLE public.establishment_fiscal_profiles (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL, organization_id uuid NOT NULL, establishment_id uuid NOT NULL,
 regime text NOT NULL CHECK (regime IN ('simples_nacional','lucro_presumido','lucro_real','mei')),
 cnae text NOT NULL CHECK (cnae ~ '^[0-9]{7}$'), state_code text NOT NULL CHECK (state_code IN ('AC','AL','AP','AM','BA','CE','DF','ES','GO','MA','MT','MS','MG','PA','PB','PR','PE','PI','RJ','RN','RS','RO','RR','SC','SP','SE','TO')),
 municipality_code text NOT NULL CHECK (municipality_code ~ '^[0-9]{7}$'), effective_from date NOT NULL, source text NOT NULL CHECK (length(trim(source)) BETWEEN 3 AND 500), created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE (tenant_id, organization_id, establishment_id, effective_from),
 FOREIGN KEY (tenant_id, organization_id, establishment_id) REFERENCES public.establishments(tenant_id, organization_id, id)
);
GRANT SELECT, INSERT ON public.establishment_fiscal_profiles TO authenticated;
GRANT ALL ON public.establishment_fiscal_profiles TO service_role;
ALTER TABLE public.establishment_fiscal_profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY fiscal_profile_read ON public.establishment_fiscal_profiles FOR SELECT TO authenticated USING (public.can_access_organization(tenant_id, organization_id));
CREATE POLICY fiscal_profile_insert ON public.establishment_fiscal_profiles FOR INSERT TO authenticated WITH CHECK (public.can_access_organization(tenant_id, organization_id, true));
CREATE TABLE public.tax_calculations (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL, organization_id uuid NOT NULL, establishment_id uuid NOT NULL,
 profile_id uuid NOT NULL REFERENCES public.establishment_fiscal_profiles(id), period date NOT NULL, tax_name text NOT NULL,
 revenue numeric(16,2) NOT NULL, exclusions numeric(16,2) NOT NULL, reduction_percent numeric(9,4) NOT NULL, rate_percent numeric(9,4) NOT NULL, credits numeric(16,2) NOT NULL,
 calculation_base numeric(16,2) NOT NULL, gross_tax numeric(16,2) NOT NULL, amount_due numeric(16,2) NOT NULL,
 source text NOT NULL, engine_version text NOT NULL DEFAULT 'explicit-base-v1', profile_snapshot jsonb NOT NULL, created_by uuid NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY (tenant_id, organization_id, establishment_id) REFERENCES public.establishments(tenant_id, organization_id, id)
);
GRANT SELECT ON public.tax_calculations TO authenticated;
GRANT ALL ON public.tax_calculations TO service_role;
ALTER TABLE public.tax_calculations ENABLE ROW LEVEL SECURITY;
CREATE POLICY tax_calculation_read ON public.tax_calculations FOR SELECT TO authenticated USING (public.can_access_organization(tenant_id, organization_id));
CREATE OR REPLACE FUNCTION public.register_company_with_cnpj(t uuid, legal_name text, trade_name text, cnpj text) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE o uuid;
BEGIN
 IF auth.uid() IS NULL OR NOT public.is_workspace_member(t,true) THEN RAISE EXCEPTION 'Sem permissão para cadastrar empresa'; END IF;
 IF length(trim(legal_name)) NOT BETWEEN 2 AND 200 OR length(trim(coalesce(trade_name,'')))>200 OR NOT public.valid_cnpj(cnpj) THEN RAISE EXCEPTION 'Confira a razão social e o CNPJ'; END IF;
 IF EXISTS (SELECT 1 FROM public.establishments e WHERE e.tenant_id=t AND e.cnpj=upper(regexp_replace(trim(cnpj),'[./[:space:]-]','','g'))) THEN RAISE EXCEPTION 'CNPJ já cadastrado neste ambiente'; END IF;
 INSERT INTO public.client_organizations(tenant_id,legal_name,trade_name) VALUES(t,trim(legal_name),nullif(trim(trade_name),'')) RETURNING id INTO o;
 INSERT INTO public.establishments(tenant_id,organization_id,name,cnpj) VALUES(t,o,trim(legal_name),cnpj);
 RETURN o;
END $$;
REVOKE ALL ON FUNCTION public.register_company_with_cnpj(uuid,text,text,text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.register_company_with_cnpj(uuid,text,text,text) TO authenticated;
CREATE OR REPLACE FUNCTION public.simulate_tax(t uuid, o uuid, e uuid, calculation_period date, tax text, revenue_value numeric, exclusions_value numeric, reduction numeric, rate numeric, credit_value numeric, reference_source text) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE p public.establishment_fiscal_profiles; base numeric; gross numeric; result_id uuid; cnpj_value text;
BEGIN
 IF auth.uid() IS NULL OR NOT public.can_access_organization(t,o,true) THEN RAISE EXCEPTION 'Sem permissão para calcular'; END IF;
 IF calculation_period IS NULL OR extract(day FROM calculation_period)<>1 OR length(trim(tax)) NOT BETWEEN 2 AND 80 OR length(trim(reference_source)) NOT BETWEEN 3 AND 500 OR revenue_value IS NULL OR exclusions_value IS NULL OR reduction IS NULL OR rate IS NULL OR credit_value IS NULL OR revenue_value NOT BETWEEN 0 AND 999999999999.99 OR exclusions_value NOT BETWEEN 0 AND revenue_value OR credit_value NOT BETWEEN 0 AND 999999999999.99 OR reduction NOT BETWEEN 0 AND 100 OR rate NOT BETWEEN 0 AND 100 OR revenue_value<>round(revenue_value,2) OR exclusions_value<>round(exclusions_value,2) OR credit_value<>round(credit_value,2) OR reduction<>round(reduction,4) OR rate<>round(rate,4) THEN RAISE EXCEPTION 'Parâmetros inválidos'; END IF;
 SELECT cnpj INTO cnpj_value FROM public.establishments WHERE tenant_id=t AND organization_id=o AND id=e;
 IF NOT coalesce(public.valid_cnpj(cnpj_value),false) THEN RAISE EXCEPTION 'Cadastre um CNPJ válido antes de calcular'; END IF;
 SELECT * INTO p FROM public.establishment_fiscal_profiles WHERE tenant_id=t AND organization_id=o AND establishment_id=e AND effective_from<=calculation_period ORDER BY effective_from DESC LIMIT 1;
 IF p.id IS NULL THEN RAISE EXCEPTION 'Não há perfil fiscal vigente para esta competência'; END IF;
 base := round((revenue_value-exclusions_value)*(1-reduction/100),2);
 gross := round(base*rate/100,2);
 INSERT INTO public.tax_calculations(tenant_id,organization_id,establishment_id,profile_id,period,tax_name,revenue,exclusions,reduction_percent,rate_percent,credits,calculation_base,gross_tax,amount_due,source,profile_snapshot,created_by)
 VALUES(t,o,e,p.id,calculation_period,trim(tax),revenue_value,exclusions_value,reduction,rate,credit_value,base,gross,greatest(gross-credit_value,0),trim(reference_source),to_jsonb(p)||jsonb_build_object('cnpj',cnpj_value),auth.uid()) RETURNING id INTO result_id;
 RETURN result_id;
END $$;
REVOKE ALL ON FUNCTION public.simulate_tax(uuid,uuid,uuid,date,text,numeric,numeric,numeric,numeric,numeric,text) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.simulate_tax(uuid,uuid,uuid,date,text,numeric,numeric,numeric,numeric,numeric,text) TO authenticated;