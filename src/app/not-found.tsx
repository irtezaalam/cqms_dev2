import Link from "next/link";

export default function RootNotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-3 bg-charcoal-950 text-center text-white">
      <p className="font-display text-5xl font-bold tracking-wide text-white/20">404</p>
      <h1 className="font-display text-2xl font-bold tracking-wide">Not found</h1>
      <Link href="/" className="text-sm text-site-orange underline">
        Go home
      </Link>
    </main>
  );
}
