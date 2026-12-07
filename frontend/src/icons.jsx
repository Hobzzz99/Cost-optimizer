// One stroke icon set: 24px grid, 1.75 stroke, round caps.
const Icon = ({ children, size = 18, label }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.75"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden={label ? undefined : true}
    role={label ? "img" : undefined}
    aria-label={label}
  >
    {children}
  </svg>
);

export const Up = (p) => <Icon {...p}><path d="M6 15l6-6 6 6" /></Icon>;
export const Down = (p) => <Icon {...p}><path d="M6 9l6 6 6-6" /></Icon>;
export const Same = (p) => <Icon {...p}><path d="M7 12h10" /></Icon>;
export const Refresh = (p) => <Icon {...p}><path d="M20 11a8 8 0 0 0-14.6-4.5M4 5v4h4M4 13a8 8 0 0 0 14.6 4.5M20 19v-4h-4" /></Icon>;
export const Table = (p) => <Icon {...p}><path d="M4 6h16M4 12h16M4 18h16M9 6v12" /></Icon>;
export const Overview = (p) => <Icon {...p}><path d="M4 5h16v5H4zM4 14h7v5H4zM14 14h6v5h-6z" /></Icon>;
export const Chart = (p) => <Icon {...p}><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" /></Icon>;
export const Mail = (p) => <Icon {...p}><path d="M3 6h18v12H3z" /><path d="M3 7l9 6 9-6" /></Icon>;
export const Exit = (p) => <Icon {...p}><path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10" /></Icon>;
export const Alert = (p) => <Icon {...p}><path d="M12 4l9 16H3z" /><path d="M12 10v4M12 17h.01" /></Icon>;
export const Close = (p) => <Icon {...p}><path d="M6 6l12 12M18 6L6 18" /></Icon>;
export const Lock = (p) => <Icon {...p}><rect x="5" y="11" width="14" height="9" rx="1.5" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></Icon>;
export const Check = (p) => <Icon {...p}><path d="M5 12l5 5 9-10" /></Icon>;
