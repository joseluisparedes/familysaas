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
      <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-soft px-2.5 py-1 text-xs font-medium text-brand">
        <Wifi className="h-3.5 w-3.5" aria-hidden="true" />
        En línea
      </span>
    );
  }

  if (!online) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-pendiente-soft px-2.5 py-1 text-xs font-semibold text-pendiente">
        <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
        Sin señal ({pendingCount} por sincronizar)
      </span>
    );
  }

  return (
    <button
      type="button"
      onClick={onSyncNow}
      className="tap-press inline-flex items-center gap-1.5 rounded-full bg-falta-soft px-2.5 py-1 text-xs font-semibold text-falta"
    >
      <RefreshCw className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
      Sincronizar ({pendingCount})
    </button>
  );
}
