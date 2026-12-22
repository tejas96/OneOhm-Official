// Reads the customer papers of the old app: files on a site, a customer or a loan, and the
// papers sales added to a quote. Project, payment and quote PDFs move with those steps.
import type pg from 'pg';

export interface OldPaper {
  readonly id: string;
  readonly table: 'documents' | 'customer_properties.documents';
  readonly url: string;
  readonly fileName: string;
  readonly size: number | null;
  readonly label: string;
  readonly loanPaper: boolean;
  readonly wantsLoan: boolean;
  readonly oldCustomerId: string;
  readonly oldPropertyId: string;
  readonly createdAt: Date;
  readonly oldUploaderId: string | null;
}

/** Files of this step. `quote_pdf` is the old app's own quotation print. */
const CUSTOMER_PAPER = `(d.entity_type in ('property','customer','loan')
  or (d.entity_type = 'quote' and coalesce(d.tag,'') <> 'quote_pdf'))`;

/** The file list the old app also kept inside each site. */
const SITE_LIST = `
  select s.id as property_id, s.customer_id, s.wants_loan, s.created_by, s.created_at as site_at, e as file
  from customer_properties s,
    jsonb_array_elements(case when jsonb_typeof(s.documents) = 'array' then s.documents else '[]'::jsonb end) e
  where e->>'url' is not null`;

export async function readPapers(old: pg.Client): Promise<OldPaper[]> {
  const { rows } = await old.query<{
    id: string;
    source: OldPaper['table'];
    url: string;
    file_name: string;
    size: string | null;
    label: string;
    loan_paper: boolean;
    wants_loan: boolean | null;
    customer_id: string;
    property_id: string;
    created_at: Date;
    created_by: string | null;
  }>(`
    with site_list as (${SITE_LIST})
    select d.id::text, 'documents' as source, d.file_url as url, d.file_name, d.file_size_bytes as size,
      coalesce(d.tag, '') as label,
      (d.entity_type = 'loan' or exists (select 1 from site_list l
        where l.property_id = d.property_id and l.file->>'url' = d.file_url and l.file->>'isLoanDoc' = 'true')) as loan_paper,
      s.wants_loan, s.customer_id, s.id as property_id, d.created_at, d.created_by
    from documents d join customer_properties s on s.id = d.property_id
    where d.deleted_at is null and ${CUSTOMER_PAPER}
    union all
    -- Only in the site's own list. One that is in the table but deleted stays out.
    select distinct on (l.property_id, l.file->>'url') md5(l.property_id::text || (l.file->>'url')),
      'customer_properties.documents', l.file->>'url',
      coalesce(nullif(l.file->>'fileName', ''), 'file'), null,
      coalesce(l.file->>'tag', ''), l.file->>'isLoanDoc' = 'true', l.wants_loan, l.customer_id,
      l.property_id, coalesce((l.file->>'uploadedAt')::timestamptz, l.site_at), l.created_by
    from site_list l
    where not exists (select 1 from documents d where d.file_url = l.file->>'url')
    order by created_at, id`);
  return rows.map((r) => ({
    id: r.id,
    table: r.source,
    url: r.url,
    fileName: r.file_name,
    size: r.size === null ? null : Number(r.size),
    label: r.label,
    loanPaper: r.loan_paper === true,
    wantsLoan: r.wants_loan === true,
    oldCustomerId: r.customer_id,
    oldPropertyId: r.property_id,
    createdAt: r.created_at,
    oldUploaderId: r.created_by,
  }));
}

/** What the old app holds in all, so no file is forgotten without a word. */
export async function countOthers(
  old: pg.Client,
): Promise<{ all: number; deleted: number; later: number; noSite: number }> {
  const { rows } = await old.query<Record<'all' | 'deleted' | 'later' | 'no_site', number>>(`
    select count(*)::int as all,
      (count(*) filter (where d.deleted_at is not null))::int as deleted,
      (count(*) filter (where d.deleted_at is null and not ${CUSTOMER_PAPER}))::int as later,
      (count(*) filter (where d.deleted_at is null and ${CUSTOMER_PAPER} and s.id is null))::int as no_site
    from documents d left join customer_properties s on s.id = d.property_id`);
  const row = rows[0];
  if (!row) throw new Error('The old documents table gave no count.');
  return { all: row.all, deleted: row.deleted, later: row.later, noSite: row.no_site };
}
