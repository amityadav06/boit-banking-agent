/** Small inline SVG icons (stroke = currentColor), so no icon library is needed. */

const base = { width: 16, height: 16, viewBox: '0 0 16 16', fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true } as const;

export const ChevronDown = () => (
  <svg {...base}>
    <path d="M4 6l4 4 4-4" />
  </svg>
);

export const ChevronLeft = () => (
  <svg {...base}>
    <path d="M10 4L6 8l4 4" />
  </svg>
);

export const ChevronRight = () => (
  <svg {...base}>
    <path d="M6 4l4 4-4 4" />
  </svg>
);

export const Check = () => (
  <svg {...base}>
    <path d="M3.5 8.5l3 3 6-7" />
  </svg>
);

export const CalendarIcon = () => (
  <svg {...base}>
    <rect x="2.5" y="3.5" width="11" height="10" rx="1.5" />
    <path d="M2.5 6.5h11M5.5 2v3M10.5 2v3" />
  </svg>
);
