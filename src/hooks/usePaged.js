import { useMemo, useState } from "react";

export function usePaged(items, size = 8) {
  const [requested, setPage] = useState(1);
  const totalPages = Math.max(1, Math.ceil(items.length / size));
  const page = Math.min(requested, totalPages);
  const pageItems = useMemo(() => items.slice((page - 1) * size, page * size), [items, page, size]);
  return { page, setPage, totalPages, pageItems };
}
