create or replace function public.pmr_failed_etl_work_orders(
  p_month text default null, p_region text default null, p_district text default null,
  p_site text default null, p_expense text default null, p_offset integer default 0
)
returns table(month text, region text, district text, site text, request_id text, etl_id text,
  test text, equipment text, work_orders jsonb)
language sql stable security definer set search_path=''
as $$
  with scope as materialized (
    select upper(trim(m.region)) as region
    from public.pmr_region_members m where m.user_id=(select auth.uid())
  ), candidates as materialized (
    select m.month, s.source_row, upper(trim(s.region)) region,
           upper(trim(s.site)) site, s.fields->>'Request ID' request_id,
           s.fields->>'ETL #' etl_id, s.fields->>'Service Request' test,
           case when d.code='NORTHERN_BORDER' then 'NORTHERN_BORDERS' else d.code end district
    from (values ('2026-10','Oct ETL Source'),('2026-11','Nov ETL Source')) m(month, source_tab)
    join public.pmr_etl_source_rows s on s.source_tab=m.source_tab
    cross join lateral (select regexp_replace(upper(trim(s.district)),'[^A-Z0-9]+','_','g') code) d
    where upper(trim(s.result))='FAIL'
      and exists (select 1 from scope a where a.region=upper(trim(s.region)))
      and (p_month is null or m.month=p_month)
      and (p_region is null or upper(trim(s.region))=p_region)
      and (p_district is null or (case when d.code='NORTHERN_BORDER' then 'NORTHERN_BORDERS' else d.code end)=p_district)
      and (p_site is null or position(upper(trim(p_site)) in upper(trim(s.site)))>0)
  ), classified as materialized (
    select c.*, case
      when c.test ~* 'COW-BACKUP BATTERY\s*-'
        then 'BATTERIES'
      when c.test ~* 'COW-AC SPLIT UNIT[^-]*-'
        then 'AIR CONDITION'
      when c.test ~* 'COW-HVAC PANEL\s*-'
        then 'HVAC PANEL'
      when c.test ~* 'COW-GENERATOR\s*-' and c.test ~* '\mATS\M|\mautomatic transfer switch\M'
        then 'ATS'
      when c.test ~* 'COW-GENERATOR\s*-'
        then 'GENERATOR'
      when c.test ~* 'COW-RECTIFIERS? AND DC PLANT\s*[-:]'
        and regexp_replace(c.test,'^.*COW-RECTIFIERS? AND DC PLANT\s*[-:]','','i') ~* '\mRECTIFIERS?\M'
        then 'RECTIFIER'
      when c.test ~* 'COW-RECTIFIERS? AND DC PLANT\s*[-:]'
        and regexp_replace(c.test,'^.*COW-RECTIFIERS? AND DC PLANT\s*[-:]','','i') ~* '\mDC (POWER )?PLANT\M|\mDC POWER SYSTEM\M'
        then 'DC POWER PLANT'
      end equipment_code
    from candidates c
  ), orders as materialized (
    select w.id, upper(trim(w.site_id)) site, upper(trim(w.element)) equipment_code,
           w.element, w.expense_type, w.workflow_status, w.status_group,
           coalesce(greatest(w.last_modified_at,w.created_at),'-infinity'::timestamptz) updated,
           row_number() over (partition by upper(trim(w.site_id)),upper(trim(w.element)),w.expense_type
                              order by greatest(w.last_modified_at,w.created_at) desc nulls last,w.id desc) priority
    from public.em_work_orders w
    where (p_expense is null or w.expense_type=p_expense)
      and exists(select 1 from public.assets a where upper(trim(a.id))=upper(trim(w.site_id)))
  ), requests as materialized (
    select o.site,o.equipment_code,
           jsonb_agg(jsonb_build_object('id',o.id,'expense_type',o.expense_type,'element',o.element,
             'status_group',o.status_group,'workflow_status',o.workflow_status)
             order by o.expense_type,o.updated desc,o.id desc) work_orders
    from orders o
    where o.expense_type='OPEX'
       or (o.expense_type='CAPEX' and o.priority=1 and o.status_group='pending')
    group by o.site,o.equipment_code
  )
  select c.month,c.region,c.district,c.site,c.request_id,c.etl_id,c.test,r.equipment_code,r.work_orders
  from classified c join requests r on r.site=c.site and r.equipment_code=c.equipment_code
  order by c.month desc,c.source_row
  limit 51 offset greatest(coalesce(p_offset,0),0)
$$;
revoke all on function public.pmr_failed_etl_work_orders(text,text,text,text,text,integer) from public,anon,authenticated;
grant execute on function public.pmr_failed_etl_work_orders(text,text,text,text,text,integer) to authenticated;
notify pgrst,'reload schema';
