export function Header({ title, action }: { title: string; action?: React.ReactNode }) {
  return (
    <header className="flex items-center justify-between border-b border-charcoal-900/10 bg-white px-4 py-4 md:hidden dark:bg-charcoal-900 dark:border-white/10">
      <h1 className="font-display text-2xl font-bold tracking-wide">{title}</h1>
      {action && <div className="flex items-center gap-2">{action}</div>}
    </header>
  );
}
