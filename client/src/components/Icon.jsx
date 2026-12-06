// Minimal stroke icons (16px grid).
const PATHS = {
  plus: 'M8 3.5v9M3.5 8h9',
  inbox: 'M2.5 9.5h3l1 1.5h3l1-1.5h3M3.8 4.2 2.5 9.5v3h11v-3l-1.3-5.3a1 1 0 0 0-1-.7H4.8a1 1 0 0 0-1 .7Z',
  folder: 'M2.5 4.5a1 1 0 0 1 1-1h2.8l1.4 1.5h4.8a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1h-9a1 1 0 0 1-1-1Z',
  chat: 'M3 3.5h10a.5.5 0 0 1 .5.5v6.5a.5.5 0 0 1-.5.5H7l-3 2.5V11H3a.5.5 0 0 1-.5-.5V4a.5.5 0 0 1 .5-.5Z',
  doc: 'M4 2.5h5l3 3v8H4ZM9 2.5v3h3M6 8.5h4M6 10.5h4',
  spark: 'M8 2.5 9.2 6.8 13.5 8l-4.3 1.2L8 13.5 6.8 9.2 2.5 8l4.3-1.2Z',
  flag: 'M3.5 13.5v-10M3.5 3.5h8l-1.5 2.5 1.5 2.5h-8',
  chevron: 'M6 4l4 4-4 4',
  layers: 'M8 2.5 13.5 5.5 8 8.5 2.5 5.5ZM2.5 8.5 8 11.5l5.5-3',
  list: 'M5.5 4.5h8M5.5 8h8M5.5 11.5h8M2.5 4.5h.01M2.5 8h.01M2.5 11.5h.01',
  check: 'M3.5 8.5 6.5 11.5 12.5 4.5',
  sync: 'M13 8a5 5 0 0 1-8.7 3.4M3 8a5 5 0 0 1 8.7-3.4M11.7 2.5v2.1H9.6M4.3 13.5v-2.1h2.1',
  rocket: 'M9.5 2.5c2.2 0 4 1.8 4 4L9 11l-4-4 4.5-4.5ZM5 7 3 7.5l-.5 2 2.5.5M9 11l-.5 2-2 .5-.5-2.5M10 6h.01M4.5 11.5 3 13',
  copy: 'M5.5 5.5v-2a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1h-2M3.5 5.5h6a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1h-6a1 1 0 0 1-1-1v-6a1 1 0 0 1 1-1Z',
  terminal: 'M2.5 3.5h11v9h-11ZM5 6.5 7 8.5 5 10.5M8.5 10.5h2.5',
  undo: 'M5.5 4.5 3 7l2.5 2.5M3 7h6.5a3.5 3.5 0 0 1 0 7H8',
  search:'M7 12a5 5 0 1 0 0-10 5 5 0 0 0 0 10ZM13.5 13.5l-3-3',
};

export default function Icon({ name, size = 16, className = '' }) {
  return (
    <svg
      className={'icon ' + className}
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={PATHS[name]} />
    </svg>
  );
}

// "my-cool-project" -> "My cool project"
export const humanize = s => {
  const t = String(s).replace(/[-_]+/g, ' ').trim();
  return t.charAt(0).toUpperCase() + t.slice(1);
};
