import type { ReactNode } from 'react';

export type IconName =
  | 'collect' | 'dashboard' | 'stock' | 'sales' | 'payments' | 'recyclers'
  | 'sun' | 'moon' | 'logout' | 'x';

const paths: Record<IconName, ReactNode> = {
  collect: (<><rect x="3" y="3" width="18" height="18" rx="5" /><path d="M12 8v8M8 12h8" /></>),
  dashboard: (<path d="M5 20v-8M12 20V5M19 20V9" />),
  stock: (<><path d="M3 8l9-5 9 5v8l-9 5-9-5V8z" /><path d="M3 8l9 5 9-5M12 13v8" /></>),
  sales: (<><path d="M2 6h11v10H2zM13 10h5l3 3v3h-8" /><circle cx="6.5" cy="17.5" r="1.8" /><circle cx="17.5" cy="17.5" r="1.8" /></>),
  payments: (<path d="M7 5h10M7 9h10M7 5c5 0 7 2 7 4s-2 4-7 4l7 6" />),
  recyclers: (<path d="M3 21V9l6 3V9l6 3V5h6v16H3z" />),
  sun: (<><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></>),
  moon: (<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" />),
  logout: (<path d="M9 4H5v16h4M16 8l4 4-4 4M20 12H9" />),
  x: (<path d="M6 6l12 12M18 6L6 18" />),
};

export default function Icon({ name }: { name: IconName }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[name]}
    </svg>
  );
}