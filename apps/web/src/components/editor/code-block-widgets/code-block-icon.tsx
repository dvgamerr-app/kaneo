// The icons of a drawn diagram's toolbar (16px grid, 1.4px stroke), so the
// code block toolbar and the diagram toolbar look the same.
const PATHS = {
  copy: (
    <>
      <rect x="5.5" y="5.5" width="8" height="8" rx="1.5" />
      <path d="M10.5 3.5v-.5A1.5 1.5 0 0 0 9 1.5H3A1.5 1.5 0 0 0 1.5 3v6A1.5 1.5 0 0 0 3 10.5h.5" />
    </>
  ),
  check: <path d="M3 8.5l3 3 7-7" />,
  render: (
    <>
      <rect x="1.5" y="2" width="5" height="4" rx="1" />
      <rect x="9.5" y="10" width="5" height="4" rx="1" />
      <path d="M4 6v2.5A1.5 1.5 0 0 0 5.5 10h4" />
    </>
  ),
};

export type CodeBlockIconName = keyof typeof PATHS;

export function CodeBlockIcon({ name }: { name: CodeBlockIconName }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 16"
      width="14"
      height="14"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {PATHS[name]}
    </svg>
  );
}
