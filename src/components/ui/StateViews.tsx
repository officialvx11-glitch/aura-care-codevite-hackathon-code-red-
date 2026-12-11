import React from 'react';
import { AlertTriangle, Inbox, RefreshCw } from 'lucide-react';

export function LoadingState({ label = 'Loading hospital records...' }: { label?: string }) {
  return (
    <div className="border border-[#172C28]/12 bg-white/50 p-8">
      <div className="space-y-3 animate-pulse">
        <div className="h-4 w-48 bg-[#DCE8DF]" />
        <div className="h-3 w-full max-w-md bg-[#172C28]/10" />
        <div className="h-3 w-full max-w-sm bg-[#172C28]/10" />
      </div>
      <p className="mt-4 text-xs text-[#4A5D59]">{label}</p>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="border border-[#172C28]/12 bg-white/50 p-10 text-center">
      <Inbox className="w-6 h-6 text-[#4A5D59] mx-auto mb-3" aria-hidden="true" />
      <h3 className="font-display text-2xl text-[#172C28] mb-1.5">{title}</h3>
      <p className="text-sm text-[#4A5D59] max-w-md mx-auto mb-5 leading-relaxed">{description}</p>
      {action}
    </div>
  );
}

export function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div className="border border-[#B63D3D]/35 bg-[#F9EBEB] p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
      <div className="flex items-start gap-3">
        <AlertTriangle className="w-5 h-5 text-[#B63D3D] shrink-0 mt-0.5" aria-hidden="true" />
        <div>
          <p className="text-sm font-semibold text-[#172C28]">Connection or Data Error</p>
          <p className="text-xs text-[#4A5D59] mt-1">{message}</p>
        </div>
      </div>
      {onRetry ? (
        <button
          type="button"
          onClick={onRetry}
          className="glass-btn inline-flex items-center gap-2 px-4 py-2 text-xs font-medium whitespace-nowrap shrink-0"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Retry
        </button>
      ) : null}
    </div>
  );
}
