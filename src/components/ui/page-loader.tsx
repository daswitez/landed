/**
 * Full-screen loading state: one azulejo tile with a native indeterminate <progress>
 * as the spinner (announced by screen readers), the wordmark and a short message.
 */
export function PageLoader({ label, message }: { label: string; message: string }) {
  return (
    <div className="ld-loader">
      <div className="ld-loader__mark">
        <span className="ld-loader__tile" aria-hidden />
        <progress className="ld-spinner" aria-label={label} />
      </div>
      <div className="flex flex-col items-center gap-2 text-center">
        <span className="text-[28px] font-semibold leading-none tracking-[-0.02em]">Landed</span>
        <p className="body m-0 text-ink-muted">{message}</p>
        <p className="m-0 text-[17px] text-telha" aria-hidden>
          <span className="place-name">Lisboa</span>
          <span className="px-2 text-[var(--pedra-400)]">·</span>
          <span className="place-name">Porto</span>
        </p>
      </div>
    </div>
  );
}
