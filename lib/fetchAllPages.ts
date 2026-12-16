/** The slice of a Supabase/PostgREST query builder that keyset paging needs. */
export type KeysetQuery<T, E = unknown> = {
  gt(column: "id", value: number): KeysetQuery<T, E>;
  order(column: "id", options: { ascending: boolean }): KeysetQuery<T, E>;
  limit(count: number): PromiseLike<{ data: T[] | null; error: E | null }>;
};

/**
 * Fetches every row by keyset paging on `id`, because PostgREST silently
 * truncates a single response at `max-rows`.
 *
 * `makeQuery` must return a fresh query each call: builders mutate in place.
 */
export async function fetchAllPages<T extends { id: number }, E>(
  makeQuery: () => KeysetQuery<T, E>,
  // Under max-rows (100,000) and well inside the authenticated statement timeout.
  pageSize = 50_000,
): Promise<{ data: T[]; error: null } | { data: null; error: E }> {
  const rows: T[] = [];
  let lastId: number | undefined;
  for (;;) {
    let query = makeQuery();
    if (lastId !== undefined) query = query.gt("id", lastId);
    const page = await query.order("id", { ascending: true }).limit(pageSize);
    if (page.error) return { data: null, error: page.error };
    // Stop only on an empty page: a short page may just be the max-rows cap.
    if (!page.data?.length) return { data: rows, error: null };
    rows.push(...page.data);
    lastId = page.data[page.data.length - 1].id;
  }
}
