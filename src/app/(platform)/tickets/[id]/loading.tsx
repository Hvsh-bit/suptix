import { Skeleton } from "@/components/ui/Skeleton";

export default function TicketDetailLoading() {
  return (
    <div className="space-y-6" aria-busy="true">
      <Skeleton className="h-44 w-full rounded-[20px]" />
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Skeleton className="h-96 lg:col-span-8 rounded-[20px]" />
        <Skeleton className="h-72 lg:col-span-4 rounded-[20px]" />
      </div>
    </div>
  );
}
