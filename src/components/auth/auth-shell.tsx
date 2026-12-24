import Link from "next/link";

/** Marco visual compartido de login / registro / facturación (mismo lenguaje que la landing). */
export function AuthShell({
  kicker,
  title,
  accent,
  subtitle,
  children,
  footer,
  wide,
}: {
  kicker: string;
  title: string;
  accent: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  wide?: boolean;
}) {
  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[radial-gradient(ellipse_at_67%_60%,#f1f3f6_0%,#fff_68%)] px-4 py-12 text-[#1a1a1a]">
      <div className={`relative z-10 w-full ${wide ? "max-w-xl" : "max-w-md"}`}>
        <div className="mb-8 text-center">
          <Link
            href="/"
            className="mx-auto mb-6 flex h-14 w-14 items-center justify-center border border-[#747f8b] pr-1.5 text-[34px] font-extrabold leading-none tracking-[-0.1em]"
          >
            B<span className="text-[#245ac1]">.</span>
          </Link>
          <p className="font-mono text-[11px] font-bold tracking-[0.11em] text-[#245ac1]">{kicker}</p>
          <h1 className="mt-3 text-4xl font-semibold tracking-[-0.06em]">
            {title} <span className="text-[#6b7581]">{accent}</span>
          </h1>
          {subtitle && <p className="mt-3 text-sm text-[#5e6670]">{subtitle}</p>}
        </div>
        <div className="rounded-2xl border border-[#dfe4e9] bg-white p-8 shadow-[0_20px_60px_-30px_rgba(26,26,26,0.25)]">
          {children}
        </div>
        {footer && <p className="mt-6 text-center text-sm text-[#5e6670]">{footer}</p>}
      </div>
    </div>
  );
}

export const authLabel =
  "mb-1.5 block font-mono text-[10px] font-semibold uppercase tracking-[0.11em] text-[#5e6670]";
export const authInput =
  "border-[#dfe4e9] bg-white text-[#1a1a1a] placeholder:text-[#9aa3ad] focus-visible:ring-[#245ac1]";
export const authError = "rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700";
