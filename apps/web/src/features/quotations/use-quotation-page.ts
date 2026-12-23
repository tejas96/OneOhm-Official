import type { QuotationListFilter, QuotationPage, QuotationSummary } from '@oneohm/api-contracts';
import { api, expectStatus } from '@/lib/api/api-client';
import { usePagedList } from '@/lib/query/use-paged-list';

/** Newest first, filtered and paged by the API (PRD 9.3). */
export function useQuotationPage(filter: QuotationListFilter, search: string) {
  return usePagedList<QuotationSummary, QuotationPage>(
    ['quotations', 'page', filter, search],
    (cursor) =>
      expectStatus(
        api.lists.quotations({
          query: {
            filter,
            limit: 30,
            ...(search ? { q: search } : {}),
            ...(cursor ? { cursor } : {}),
          },
        }),
        200,
      ),
  );
}
