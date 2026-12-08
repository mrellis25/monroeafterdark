import type { BookStatus } from '../types.ts';
const LABEL: Record<BookStatus, string> = { new: 'What’s New', incoming: 'Incoming', published: 'Published', draft: 'Draft' };
export function StatusBadge({ status }: { status: BookStatus }) {
  return <span className={`badge badge-${status}`}>{LABEL[status]}</span>;
}
export const statusLabel = (s: BookStatus) => LABEL[s];
