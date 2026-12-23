import { Skeleton } from "@/components/ui/Skeleton";

export default function SeguridadLoading() {
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Skeleton className="h-3 w-36" />
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-4 w-80 max-w-full" />
      </div>
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Skeleton className="h-72 rounded-[20px]" />
        <Skeleton className="h-72 rounded-[20px]" />
        <Skeleton className="h-64 rounded-[20px] lg:col-span-2" />
      </div>
    </div>
  );
}
