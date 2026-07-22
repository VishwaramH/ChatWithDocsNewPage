export default function LoadingSkeleton() {
  return (
    <div className="flex items-end gap-2">
      <div className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full bg-slate-200 text-xs font-semibold text-slate-500">
        AI
      </div>
      <div className="w-64 space-y-2 rounded-2xl border border-slate-200 bg-white px-4 py-3.5 shadow-sm">
        <div className="h-3 w-full animate-pulse rounded bg-slate-200" />
        <div className="h-3 w-4/5 animate-pulse rounded bg-slate-200" />
        <div className="h-3 w-3/5 animate-pulse rounded bg-slate-200" />
      </div>
    </div>
  );
}
