import { redirect } from "next/navigation";

/**
 * Manually editing a paginated URL to a page beyond the last one (e.g.
 * ?page=50 when there are only 3) used to just render an empty list next
 * to a nonsensical "Page 50 of 3". This redirects to the last valid page
 * instead. Call it after the count query, once totalPages is known.
 */
export function redirectIfPageOutOfRange(
  page: number,
  totalPages: number,
  basePath: string,
  extraParams?: Record<string, string | undefined>
) {
  if (page <= totalPages) return;

  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(extraParams ?? {})) {
    if (value) params.set(key, value);
  }
  if (totalPages > 1) params.set("page", String(totalPages));

  const query = params.toString();
  redirect(query ? `${basePath}?${query}` : basePath);
}
