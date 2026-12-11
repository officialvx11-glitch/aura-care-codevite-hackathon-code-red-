import { AlertCircle, CheckCircle2, Clock, Slash } from 'lucide-react';

type Tone = 'connected' | 'warning' | 'alert' | 'neutral';

export function StatusIndicator({
  tone,
  label,
}: {
  tone: Tone;
  label: string;
}) {
  const styles: Record<Tone, string> = {
    connected: 'text-[#174C43]',
    warning: 'text-[#8C5B1A]',
    alert: 'text-[#B63D3D]',
    neutral: 'text-[#4A5D59]',
  };

  const Icon =
    tone === 'connected'
      ? CheckCircle2
      : tone === 'alert'
      ? AlertCircle
      : tone === 'warning'
      ? Clock
      : Slash;

  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${styles[tone]}`}>
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span className="whitespace-nowrap">{label}</span>
    </span>
  );
}
