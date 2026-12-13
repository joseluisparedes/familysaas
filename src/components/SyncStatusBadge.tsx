import { RefreshCw, Wifi, WifiOff } from "lucide-react";

interface SyncStatusBadgeProps {
  online: boolean;
  pendingCount: number;
  onSyncNow?: () => void;
}

export function SyncStatusBadge({
  online,
  pendingCount,
  onSyncNow,
}: SyncStatusBadgeProps) {
  if (online && pendingCount === 0) {
    return (
      <span className="inline-flex min-h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-primary-soft px-2.5 py-1 font-display text-xs font-semibold text-primary">
        <Wifi className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span className="hidden sm:inline">En línea</span>
        <span className="sm:hidden">Online</span>
      </span>
    );
  }

  if (!online) {
    return (
      <span className="alert-warning-ui inline-flex min-h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 font-display text-xs font-semibold tabular-nums">
        <WifiOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>Offline ({pendingCount})</span>
      </span>
    );
  }

  return (
    <button
      type="button"
      onClick={onSyncNow}
      className="tap-press inline-flex min-h-11 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-secondary/40 bg-secondary-soft px-3 py-1 font-display text-xs font-semibold text-main tabular-nums"
    >
      <RefreshCw
        className="h-3.5 w-3.5 shrink-0 animate-spin text-secondary"
        aria-hidden="true"
      />
      <span>Sync ({pendingCount})</span>
    </button>
  );
}
