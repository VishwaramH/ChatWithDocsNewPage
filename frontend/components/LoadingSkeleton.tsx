import { SparkleIcon } from "./icons";

export default function LoadingSkeleton() {
  return (
    <div className="flex animate-fade-in-up items-end gap-2">
      <div className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full bg-zinc-100 text-zinc-500 shadow-soft">
        <SparkleIcon className="h-3.5 w-3.5" />
      </div>
      <div className="w-64 space-y-2 rounded-2xl border border-zinc-200 bg-white px-4 py-3.5 shadow-soft">
        <div className="h-3 w-full animate-pulse rounded-full bg-zinc-200" />
        <div className="h-3 w-4/5 animate-pulse rounded-full bg-zinc-200" />
        <div className="h-3 w-3/5 animate-pulse rounded-full bg-zinc-200" />
      </div>
    </div>
  );
}
