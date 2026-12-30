import { Loader2, RefreshCw } from "lucide-react";

export function Spinner({ label = "Loading…" }: { label?: string }) {
  return (
    <div className="feedback" role="status">
      <Loader2 className="spin" size={28} aria-hidden />
      <p>{label}</p>
    </div>
  );
}

export function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  return (
    <div className="feedback feedback-error" role="alert">
      <p>{message}</p>
      <button type="button" className="btn btn-outline" onClick={onRetry}>
        <RefreshCw size={16} aria-hidden /> Retry
      </button>
    </div>
  );
}
