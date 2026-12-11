export function formatPatientFriendlyError(
  err: unknown,
  fallback = 'We could not complete that administrative step right now.'
): string {
  const raw = err instanceof Error ? err.message : typeof err === 'string' ? err : '';
  const lower = raw.toLowerCase();

  if (!raw) return fallback;
  if (lower.includes('429') || lower.includes('quota') || lower.includes('rate limit')) {
    return 'Our receptionist is handling high demand right now. Please wait a few seconds and try again, or connect directly with hospital staff.';
  }
  if (lower.includes('504') || lower.includes('timeout') || lower.includes('timed out')) {
    return 'The hospital service took longer than expected to respond. Your existing session details are preserved — please retry or request staff assistance.';
  }
  if (lower.includes('failed to fetch') || lower.includes('network') || lower.includes('econn')) {
    return 'Connection to the hospital desk was interrupted. Your session remains saved; please check connectivity and retry.';
  }
  if (lower.includes('503') || lower.includes('sarvam') || lower.includes('not_connected')) {
    return 'Voice audio transcription is temporarily unavailable. You can continue immediately by typing your message below or calling hospital staff.';
  }
  if (lower.includes('gemini_api_key') || lower.includes('not configured') || lower.includes('500')) {
    return 'Automated assistance is temporarily unavailable. Please use the direct portal forms or request human hospital staff assistance.';
  }
  if (lower.includes('already booked') || lower.includes('unavailable') || lower.includes('409')) {
    return 'That slot was just updated or reserved. Please choose another available time or check your existing appointments.';
  }
  if (lower.includes('authentication required') || lower.includes('token') || lower.includes('401')) {
    return 'Your session needs to be refreshed. Please sign in again with Google to continue.';
  }
  return raw;
}

export async function copyTextSafely(text: string): Promise<boolean> {
  try {
    if (navigator?.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback ignored when clipboard API is blocked in sandboxed iframes
  }
  return false;
}
