import { useEffect, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";

export function cx(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(" ");
}

type Variant = "primary" | "ink" | "ghost" | "outline" | "danger";
export function Button({ variant = "primary", size = "md", className, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: "sm" | "md" }) {
  return (
    <button
      {...p}
      className={cx(
        "inline-flex items-center justify-center gap-2 rounded-full font-display font-medium transition disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap",
        size === "sm" ? "h-8 px-3.5 text-[13px]" : "h-10 px-5 text-sm",
        variant === "primary" && "bg-blue text-white hover:bg-[#2F4BE6]",
        variant === "ink" && "bg-ink text-white hover:bg-black",
        variant === "ghost" && "hover:bg-black/5",
        variant === "outline" && "border border-line bg-white hover:border-ink/30",
        variant === "danger" && "text-bad hover:bg-bad/10",
        className,
      )}
    />
  );
}

export function Card({ className, children, ...p }: { className?: string; children: ReactNode } & React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div {...p} className={cx("rounded-[20px] bg-card border border-line/70", className)}>
      {children}
    </div>
  );
}

export function Field({ label, children, hint, className }: { label: string; children: ReactNode; hint?: string; className?: string }) {
  return (
    <label className={cx("block", className)}>
      <span className="block text-[12px] font-semibold text-gray-2 mb-1.5">{label}</span>
      {children}
      {hint && <span className="block text-[11px] text-gray-1 mt-1">{hint}</span>}
    </label>
  );
}

const inputCls = "w-full h-10 rounded-xl border border-line bg-white px-3 text-sm outline-none focus:border-blue focus:ring-2 focus:ring-blue/15";
export function Input(p: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...p} className={cx(inputCls, p.className)} />;
}
export function Select(p: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...p} className={cx(inputCls, "pr-8", p.className)} />;
}
export function Textarea(p: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...p} className={cx(inputCls, "h-auto py-2 min-h-20", p.className)} />;
}

export function Pill({ children, color, className }: { children: ReactNode; color?: string; className?: string }) {
  return (
    <span
      className={cx("inline-flex items-center gap-1.5 rounded-full px-2.5 h-6 text-[12px] font-medium whitespace-nowrap", !color && "bg-paper text-gray-2", className)}
      style={color ? { background: color + "1A", color } : undefined}
    >
      {children}
    </span>
  );
}

export function Dot({ color }: { color: string }) {
  return <span className="inline-block w-2 h-2 rounded-full shrink-0" style={{ background: color }} />;
}

export function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    if (!open) return;
    const h = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-ink/40 p-4 pt-[8vh] overflow-y-auto" onMouseDown={onClose}>
      <div className={cx("w-full rounded-[24px] bg-white p-6 shadow-2xl", wide ? "max-w-3xl" : "max-w-lg")} onMouseDown={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-xl">{title}</h2>
          <button onClick={onClose} className="text-gray-1 hover:text-ink text-2xl leading-none cursor-pointer" aria-label="Fechar">×</button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Drawer({ open, onClose, children }: { open: boolean; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const h = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-40 bg-ink/30" onMouseDown={onClose}>
      <aside className="absolute right-0 top-0 h-full w-full max-w-[560px] bg-paper shadow-2xl overflow-y-auto" onMouseDown={(e) => e.stopPropagation()}>
        {children}
      </aside>
    </div>
  );
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
      <div>
        <h1 className="text-[32px] leading-tight">{title}</h1>
        {subtitle && <p className="text-gray-2 mt-1 text-sm">{subtitle}</p>}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="text-center text-sm text-gray-1 py-10">{children}</div>;
}

export function Progress({ pct, color = "#3B5BFF" }: { pct: number; color?: string }) {
  return (
    <div className="h-2 rounded-full bg-paper overflow-hidden">
      <div className="h-full rounded-full transition-all" style={{ width: `${Math.max(0, Math.min(100, pct))}%`, background: color }} />
    </div>
  );
}

export function Tabs<T extends string | number | boolean | null>({ value, onChange, items }: { value: T; onChange: (v: T) => void; items: { value: T; label: ReactNode }[] }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {items.map((it) => (
        <button
          key={String(it.value)}
          onClick={() => onChange(it.value)}
          className={cx(
            "h-8 px-3.5 rounded-full text-[13px] font-display font-medium transition cursor-pointer",
            value === it.value ? "bg-ink text-white" : "bg-white border border-line text-gray-2 hover:text-ink",
          )}
        >
          {it.label}
        </button>
      ))}
    </div>
  );
}

export function Stat({ label, value, sub, accent }: { label: string; value: ReactNode; sub?: ReactNode; accent?: boolean }) {
  return (
    <Card className={cx("p-5", accent && "!bg-blue !border-blue text-white")}>
      <div className={cx("text-[12px] font-semibold mb-2", accent ? "text-white/70" : "text-gray-2")}>{label}</div>
      <div className="display text-[28px] leading-none">{value}</div>
      {sub && <div className={cx("text-[12px] mt-2", accent ? "text-white/80" : "text-gray-2")}>{sub}</div>}
    </Card>
  );
}

export function ErrorText({ error }: { error?: { message: string } | null }) {
  if (!error) return null;
  let msg = error.message;
  try {
    const parsed = JSON.parse(msg);
    if (Array.isArray(parsed)) msg = parsed.map((e: { message: string }) => e.message).join(". ");
  } catch {
    /* mensagem simples */
  }
  return <p className="text-sm text-bad mt-2">{msg}</p>;
}
