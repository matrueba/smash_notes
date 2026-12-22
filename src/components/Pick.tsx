/**
 * Vector guitar pick. Its colour comes from `color` in the CSS of whoever uses it.
 * The same outline is the --pick mask in globals.css: change both together.
 */
export function Pick({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden>
      <path
        d="M32 3C42 3 50 4.6 55 7C61 10 62.5 16 60.5 23C56.5 37 47 50 38.5 58.5C34.5 62.5 29.5 62.5 25.5 58.5C17 50 7.5 37 3.5 23C1.5 16 3 10 9 7C14 4.6 22 3 32 3Z"
        fill="currentColor" stroke="var(--ink)" strokeWidth="3" paintOrder="stroke"
      />
    </svg>
  );
}
