/** Logo Study Buddy (ikon puzzle + tulisan) dari web/public. */
export function Logo({ size = 36, wordmark = true }: { size?: number; wordmark?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2">
      <img src="/logo-mark.png" alt={wordmark ? '' : 'Study Buddy'} width={size} height={size} />
      {wordmark && <img src="/logo-wordmark.png" alt="Study Buddy" style={{ height: size * 0.62, width: 'auto' }} />}
    </span>
  );
}
