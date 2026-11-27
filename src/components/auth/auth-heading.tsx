export function AuthHeading({ title, body }: { title: string; body: string }) {
  return (
    <div className="mb-8 flex flex-col gap-3">
      <h1 id="auth-title" className="m-0 text-balance text-[clamp(2rem,1.5rem+2vw,2.75rem)] font-light leading-[1.05] tracking-[-0.025em]">
        {title}
      </h1>
      <p className="body-l m-0 text-ink-muted">{body}</p>
    </div>
  );
}
