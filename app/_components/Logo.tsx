import Link from "next/link";

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg aria-hidden="true" className={className} viewBox="0 0 24 24" fill="none">
      <path d="M6 2h9l5 5v13a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2Z" fill="hsl(var(--primary))" />
      <path d="m8 13.5 2.75 2.75L16 11" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function Logo() {
  return (
    <Link href="/" dir="ltr" className="inline-flex items-center gap-2 whitespace-nowrap text-lg font-semibold tracking-tight">
      <LogoMark className="size-7" />
      FormCraftAI
    </Link>
  );
}
