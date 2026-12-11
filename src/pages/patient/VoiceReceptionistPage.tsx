import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Mic,
  MicOff,
  PhoneOff,
  RefreshCw,
  Send,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  UserPlus,
  Volume2,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { collection, limit, onSnapshot, query, where } from 'firebase/firestore';
import {
  JOURNEY_STATE_LABELS,
  LANGUAGE_LABELS,
  type ActionConfirmationRecord,
  type ConsentFlags,
  type JourneyResumeResponse,
  type LanguageMode,
  type SafetyAssessment,
  type TranscriptTurn,
} from '../../../shared/types';
import { JourneyTimelinePanel } from '../../components/journey/JourneyTimelinePanel';
import { PageHeader } from '../../components/ui/PageHeader';
import { StatusIndicator } from '../../components/ui/StatusIndicator';
import { useAuth } from '../../contexts/AuthContext';
import { useHospital } from '../../contexts/HospitalContext';
import { copyTextSafely, formatPatientFriendlyError } from '../../lib/errorMessages';
import { db, handleFirestoreError, OperationType } from '../../lib/firebase';

type VoiceState = 'idle' | 'listening' | 'processing' | 'speaking';
type MicPermissionState = 'prompt' | 'granted' | 'denied' | 'unavailable';

function formatCallDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

interface BrowserSpeechRecognition {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function VoiceReceptionistPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const {
    activePatientId,
    patients,
    journeys,
    handoffs,
    refreshAll,
    resumeJourney,
    updateJourneyConsent,
    createHandoff,
    getAuthHeaders,
  } = useHospital();
  const [sessionId] = useState(() => `sess_${Date.now().toString(36)}`);
  const [language, setLanguage] = useState<LanguageMode>('en-hi');
  const [conversationActive, setConversationActive] = useState(false);
  const [muted, setMuted] = useState(false);
  const [voiceState, setVoiceState] = useState<VoiceState>('idle');
  const [micPermission, setMicPermission] = useState<MicPermissionState>('prompt');
  const [callSeconds, setCallSeconds] = useState(0);
  const [processingLabel, setProcessingLabel] = useState('Screening safety & understanding request...');
  const [lastFailedUtterance, setLastFailedUtterance] = useState<string | null>(null);
  const [copiedSession, setCopiedSession] = useState(false);
  const [micPermissionError, setMicPermissionError] = useState<string | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const [sarvamStatus, setSarvamStatus] = useState<{
    configured: boolean;
    reason?: string;
  } | null>(null);
  const [turns, setTurns] = useState<TranscriptTurn[]>([]);
  const [syncedTakeoverTurns, setSyncedTakeoverTurns] = useState<TranscriptTurn[]>([]);
  const [activeHandoffId, setActiveHandoffId] = useState<string | null>(null);
  const [latestSafety, setLatestSafety] = useState<SafetyAssessment | null>(null);
  const [resumeSnapshot, setResumeSnapshot] = useState<JourneyResumeResponse | null>(null);
  const [pendingConfirmation, setPendingConfirmation] = useState<ActionConfirmationRecord | null>(
    null
  );
  const [confirmingAction, setConfirmingAction] = useState(false);
  const [textInput, setTextInput] = useState('');
  const [audioLevel, setAudioLevel] = useState(0);
  const [handoffMessage, setHandoffMessage] = useState<string | null>(null);
  const [requestingHuman, setRequestingHuman] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const rafRef = useRef<number | null>(null);
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const mutedRef = useRef(muted);
  mutedRef.current = muted;

  const activePatient = patients.find((p) => p.id === activePatientId);
  const activeJourney = journeys.find((j) => j.patientId === activePatientId);
  const normalizedConvId = sessionId.replace(/[^a-zA-Z0-9_-]/g, '_');

  const liveSessionHandoff = useMemo(() => {
    if (activeHandoffId) {
      const byId = handoffs.find((h) => h.id === activeHandoffId);
      if (byId) return byId;
    }
    return (
      handoffs.find(
        (h) => h.conversationId === sessionId || h.conversationId === normalizedConvId
      ) || null
    );
  }, [handoffs, activeHandoffId, sessionId, normalizedConvId]);

  const displayTurns = useMemo(() => {
    const existingIds = new Set(turns.map((t) => t.id));
    const additions = syncedTakeoverTurns.filter((ev) => !existingIds.has(ev.id));
    return [...turns, ...additions].sort((a, b) =>
      String(a.timestamp).localeCompare(String(b.timestamp))
    );
  }, [turns, syncedTakeoverTurns]);

  useEffect(() => {
    fetch('/api/voice/status')
      .then((r) => r.json())
      .then((data) => setSarvamStatus({ configured: Boolean(data.configured), reason: data.reason }))
      .catch(() =>
        setSarvamStatus({ configured: false, reason: 'Unable to query voice provider status.' })
      );
  }, []);

  useEffect(() => {
    if (!user || !activePatientId) {
      setResumeSnapshot(null);
      return;
    }
    let cancelled = false;
    resumeJourney(activePatientId, sessionId)
      .then((snap) => {
        if (!cancelled) setResumeSnapshot(snap);
      })
      .catch(() => {
        // Ignore if journey hasn't been initialized yet
      });
    return () => {
      cancelled = true;
    };
  }, [user, activePatientId, sessionId, activeJourney?.stateVersion, resumeJourney]);

  // Real-time Firestore listener so live human staff takeover messages sync to patient browser
  useEffect(() => {
    if (!user) {
      setSyncedTakeoverTurns([]);
      return;
    }
    const q = query(
      collection(db, 'conversation_events'),
      where('ownerUid', '==', user.uid),
      limit(100)
    );
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const next: TranscriptTurn[] = [];
        for (const docSnap of snapshot.docs) {
          const d = docSnap.data() as Record<string, unknown>;
          const evConv = String(d.conversationId || '');
          if (evConv !== normalizedConvId && evConv !== sessionId) continue;
          const speaker = String(d.speaker || '');
          if (speaker !== 'staff_human' && !(speaker === 'system_safety' && d.handoffId)) {
            continue;
          }
          const rawTs = d.createdAt;
          let tsIso = new Date().toISOString();
          if (typeof rawTs === 'string') tsIso = rawTs;
          else if (
            rawTs &&
            typeof rawTs === 'object' &&
            'toDate' in rawTs &&
            typeof (rawTs as { toDate: () => Date }).toDate === 'function'
          ) {
            tsIso = (rawTs as { toDate: () => Date }).toDate().toISOString();
          }
          next.push({
            id: String(d.id || docSnap.id),
            speaker: speaker as TranscriptTurn['speaker'],
            staffLabel: d.staffLabel ? String(d.staffLabel) : undefined,
            handoffId: d.handoffId ? String(d.handoffId) : undefined,
            text: String(d.text || ''),
            language: (d.language as LanguageMode) || 'en-hi',
            timestamp: tsIso,
          });
        }
        next.sort((a, b) => a.timestamp.localeCompare(b.timestamp));
        setSyncedTakeoverTurns(next);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, 'conversation_events');
        } catch (formatted) {
          console.warn('Patient conversation_events listener notice:', formatted);
        }
      }
    );
    return unsubscribe;
  }, [user, sessionId, normalizedConvId]);

  // Cleanup microphone & audio analyzer on unmount
  useEffect(() => {
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      if (streamRef.current) streamRef.current.getTracks().forEach((t) => t.stop());
      if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
        void audioCtxRef.current.close();
      }
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // ignore
        }
      }
    };
  }, []);

  // Real call duration timer while conversation is active
  useEffect(() => {
    if (!conversationActive) return;
    const timer = window.setInterval(() => {
      setCallSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [conversationActive]);

  // Draw real AudioContext AnalyserNode waveform onto canvas (never simulated)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const draw = () => {
      const width = canvas.width;
      const height = canvas.height;
      ctx.clearRect(0, 0, width, height);

      // Baseline horizontal guide
      ctx.strokeStyle = 'rgba(23, 44, 40, 0.14)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, height / 2);
      ctx.lineTo(width, height / 2);
      ctx.stroke();

      const analyser = analyserRef.current;
      if (conversationActive && analyser && !mutedRef.current) {
        const bufferLen = analyser.fftSize;
        const dataArray = new Uint8Array(bufferLen);
        analyser.getByteTimeDomainData(dataArray);

        let sumSquares = 0;
        ctx.strokeStyle = '#174C43';
        ctx.lineWidth = 2;
        ctx.beginPath();

        const sliceWidth = width / bufferLen;
        let x = 0;
        for (let i = 0; i < bufferLen; i++) {
          const v = (dataArray[i] - 128) / 128;
          sumSquares += v * v;
          const y = height / 2 + v * (height * 0.42);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
          x += sliceWidth;
        }
        ctx.stroke();

        const rms = Math.sqrt(sumSquares / bufferLen);
        setAudioLevel(Math.min(100, Math.round(rms * 260)));
      } else {
        setAudioLevel(0);
      }

      rafRef.current = requestAnimationFrame(draw);
    };

    rafRef.current = requestAnimationFrame(draw);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [conversationActive]);

  const speakResponse = async (text: string, lang: LanguageMode) => {
    setVoiceState('speaking');
    if (sarvamStatus?.configured) {
      try {
        const ttsRes = await fetch('/api/voice/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text, language: lang }),
        });
        if (ttsRes.ok) {
          const { audioBase64, mimeType } = (await ttsRes.json()) as {
            audioBase64: string;
            mimeType: string;
          };
          const audio = new Audio(`data:${mimeType};base64,${audioBase64}`);
          await new Promise<void>((resolve) => {
            audio.onended = () => resolve();
            audio.onerror = () => resolve();
            void audio.play().catch(() => resolve());
          });
          setVoiceState(conversationActive ? 'listening' : 'idle');
          return;
        }
      } catch {
        // Fall through honestly if TTS fails
      }
    }

    // Optional browser SpeechSynthesis only when local device audio is available
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      await new Promise<void>((resolve) => {
        const utter = new SpeechSynthesisUtterance(text);
        utter.lang = lang === 'hi' ? 'hi-IN' : 'en-IN';
        utter.onend = () => resolve();
        utter.onerror = () => resolve();
        window.speechSynthesis.cancel();
        window.speechSynthesis.speak(utter);
      });
    }
    setVoiceState(conversationActive ? 'listening' : 'idle');
  };

  const sendUtterance = async (utterance: string, options?: { skipUserAppend?: boolean }) => {
    const trimmed = utterance.trim();
    if (!trimmed) return;

    setApiError(null);
    setLastFailedUtterance(null);
    setHandoffMessage(null);
    if (!options?.skipUserAppend) {
      const patientTurn: TranscriptTurn = {
        id: `local_${Date.now()}`,
        speaker: 'patient',
        text: trimmed,
        language,
        timestamp: new Date().toISOString(),
      };
      setTurns((prev) => [...prev, patientTurn]);
      setTextInput('');
    }
    setProcessingLabel('Screening safety & understanding request...');
    setVoiceState('processing');

    try {
      const headers = await getAuthHeaders();
      const res = await fetch('/api/ai/receptionist', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          sessionId,
          utterance: trimmed,
          language,
          patientId: activePatientId || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || `Server receptionist request failed (${res.status}).`);
      }

      setTurns((prev) => [...prev, data.replyTurn]);
      setLatestSafety(data.safetyAssessment);
      if (data.journeySummary) {
        setResumeSnapshot(data.journeySummary);
      }
      if (
        !data.safetyAssessment?.allowed ||
        data.handoffId ||
        data.journeySummary?.journey?.confirmationStatus?.status === 'expired'
      ) {
        setPendingConfirmation(null);
      } else if (data.pendingConfirmation) {
        setPendingConfirmation(data.pendingConfirmation);
      }
      if (data.handoffId) {
        setActiveHandoffId(String(data.handoffId));
        setHandoffMessage(
          `Staff assistance requested (Ticket ${data.handoffId}). Waiting for acknowledgment — no staff member has answered yet.`
        );
      }
      await refreshAll();
      await speakResponse(data.replyTurn.text, language);
    } catch (err) {
      setLastFailedUtterance(trimmed);
      setApiError(formatPatientFriendlyError(err));
      setVoiceState(conversationActive ? 'listening' : 'idle');
    }
  };

  const executePendingConfirmation = async () => {
    if (!pendingConfirmation) return;
    setConfirmingAction(true);
    setApiError(null);
    setProcessingLabel('Verifying confirmation & updating hospital schedule...');
    try {
      const headers = await getAuthHeaders();
      const payload: Record<string, unknown> = {
        patientId: pendingConfirmation.patientId,
        confirmationId: pendingConfirmation.id,
        idempotencyKey: `voice_${pendingConfirmation.action}_${pendingConfirmation.id}`,
      };
      if (pendingConfirmation.slotId) payload.slotId = pendingConfirmation.slotId;
      if (pendingConfirmation.appointmentId) {
        payload.appointmentId = pendingConfirmation.appointmentId;
      }
      if (pendingConfirmation.newSlotId) payload.newSlotId = pendingConfirmation.newSlotId;

      const res = await fetch(`/api/tools/${pendingConfirmation.action}`, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || `Action execution failed (${res.status})`);

      const confirmTurn: TranscriptTurn = {
        id: `conf_turn_${Date.now()}`,
        speaker: 'aura',
        text: `Confirmed atomically in Firestore: ${pendingConfirmation.summary}.`,
        language,
        timestamp: new Date().toISOString(),
        toolCalls: [
          {
            name: pendingConfirmation.action,
            status: 'executed',
            summary: `Committed with confirmation ${pendingConfirmation.id}`,
          },
        ],
      };
      setTurns((prev) => [...prev, confirmTurn]);
      setPendingConfirmation(null);
      await refreshAll();
    } catch (err) {
      setApiError(formatPatientFriendlyError(err));
    } finally {
      setConfirmingAction(false);
    }
  };

  const startConversation = async () => {
    setMicPermissionError(null);
    setApiError(null);
    setCallSeconds(0);

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setMicPermission('unavailable');
      setMicPermissionError(
        'Microphone capture API is unavailable in this browser context. You may still send typed receptionist queries below.'
      );
      setConversationActive(true);
      setVoiceState('listening');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      setMicPermission('granted');

      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const audioCtx = new AudioCtx();
      audioCtxRef.current = audioCtx;
      const source = audioCtx.createMediaStreamSource(stream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      analyserRef.current = analyser;

      setConversationActive(true);
      setMuted(false);
      setVoiceState('listening');

      // Attach browser SpeechRecognition if available for hands-free capture when Sarvam is not connected
      const SpeechRec =
        (window as unknown as { SpeechRecognition?: new () => BrowserSpeechRecognition }).SpeechRecognition ||
        (window as unknown as { webkitSpeechRecognition?: new () => BrowserSpeechRecognition }).webkitSpeechRecognition;
      if (SpeechRec) {
        const rec = new SpeechRec();
        rec.lang = language === 'hi' ? 'hi-IN' : 'en-IN';
        rec.interimResults = false;
        rec.continuous = true;
        rec.onresult = (event) => {
          if (mutedRef.current) return;
          const last = event.results[event.results.length - 1];
          const spoken = last?.[0]?.transcript;
          if (spoken) void sendUtterance(spoken);
        };
        rec.onerror = (ev) => {
          if (ev.error === 'not-allowed') {
            setMicPermissionError('Speech recognition permission denied by browser.');
          }
        };
        try {
          rec.start();
          recognitionRef.current = rec;
        } catch {
          // Ignore if browser blocks concurrent speech recognition
        }
      }
    } catch (err) {
      setMicPermission('denied');
      setMicPermissionError(
        err instanceof Error
          ? `Microphone permission or hardware notice: ${err.message}`
          : 'Microphone access denied.'
      );
      setConversationActive(false);
      setVoiceState('idle');
    }
  };

  const endConversation = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
      void audioCtxRef.current.close();
      audioCtxRef.current = null;
    }
    analyserRef.current = null;
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setConversationActive(false);
    setVoiceState('idle');
    setAudioLevel(0);
  };

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    if (streamRef.current) {
      streamRef.current.getAudioTracks().forEach((t) => {
        t.enabled = !next;
      });
    }
  };

  const handleManualHumanHandoff = async () => {
    if (!user) {
      setApiError('Sign in with Google above to persist a human handoff ticket in Firestore.');
      return;
    }
    setRequestingHuman(true);
    setApiError(null);
    try {
      const h = await createHandoff({
        conversationId: sessionId,
        patientId: activePatientId || undefined,
        reason: 'Patient clicked Request Human Assistance inside Voice Receptionist.',
        priority: 'high',
        safetyTier: 'CLINICAL_OR_UNCERTAIN',
        urgencyCategory: 'coordinator_assist',
        language,
      });
      setPendingConfirmation(null);
      setActiveHandoffId(h.id);
      setHandoffMessage(
        `Staff assistance requested (${h.id}). Waiting for acknowledgment — no staff member has answered yet.`
      );
    } catch (err) {
      setApiError(err instanceof Error ? err.message : 'Unable to escalate to human staff.');
    } finally {
      setRequestingHuman(false);
    }
  };

  const liveHandoffState =
    liveSessionHandoff?.handoffState ||
    (liveSessionHandoff?.status === 'accepted'
      ? 'STAFF_CONNECTED'
      : liveSessionHandoff?.status === 'acknowledged'
      ? 'ACKNOWLEDGED'
      : liveSessionHandoff?.status === 'resolved'
      ? 'RESOLVED'
      : 'PENDING');

  const isStaffConnected = liveSessionHandoff ? liveHandoffState === 'STAFF_CONNECTED' : false;

  return (
    <div>
      <PageHeader
        kicker="Patient Portal · Voice Receptionist"
        title="Speak with AURA Reception"
        description="Multilingual hospital coordination in English, Hindi, or code-switched Hinglish. Live microphone levels and server-side safety gates run continuously."
        actions={
          <button
            type="button"
            disabled={requestingHuman}
            onClick={() => void handleManualHumanHandoff()}
            className="glass-btn-danger-soft inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold whitespace-nowrap"
          >
            <UserPlus className="w-4 h-4" />
            {requestingHuman ? 'Connecting to hospital staff...' : 'Request Human Assistance'}
          </button>
        }
      />

      {/* Connection, Timer & Provider Status Strip */}
      <div className="border border-[#172C28]/12 bg-white/80 px-5 py-3.5 mb-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-4 text-xs">
          <button
            type="button"
            onClick={() => {
              void copyTextSafely(sessionId).then((ok) => {
                if (ok) {
                  setCopiedSession(true);
                  window.setTimeout(() => setCopiedSession(false), 1800);
                }
              });
            }}
            className="inline-flex items-center gap-1.5 font-mono text-[#4A5D59] hover:text-[#172C28]"
            title="Copy Session ID"
          >
            <span>Session: {sessionId}</span>
            {copiedSession ? (
              <Check className="w-3 h-3 text-[#174C43]" />
            ) : (
              <Copy className="w-3 h-3" />
            )}
          </button>
          <span className="text-[#4A5D59]">·</span>
          <span className="inline-flex items-center gap-1.5 font-mono text-[#172C28] tabular-nums">
            <Clock className="w-3.5 h-3.5 text-[#174C43]" />
            {formatCallDuration(callSeconds)}
          </span>
          <span className="text-[#4A5D59]">·</span>
          <span>
            Active Patient:{' '}
            <strong className="text-[#172C28]">
              {activePatient ? `${activePatient.fullName} (${activePatient.mrn})` : 'Guest Caller'}
            </strong>
          </span>
          {activeJourney ? (
            <>
              <span className="text-[#4A5D59]">·</span>
              <span>
                Journey State:{' '}
                <strong className="text-[#174C43]">
                  {JOURNEY_STATE_LABELS[activeJourney.currentState]} (v{activeJourney.stateVersion})
                </strong>
              </span>
            </>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <StatusIndicator
            tone={
              micPermission === 'granted'
                ? 'connected'
                : micPermission === 'denied' || micPermission === 'unavailable'
                ? 'alert'
                : 'neutral'
            }
            label={`Mic: ${micPermission}`}
          />
          {sarvamStatus ? (
            <StatusIndicator
              tone={sarvamStatus.configured ? 'connected' : 'warning'}
              label={
                sarvamStatus.configured
                  ? 'Sarvam STT/TTS Connected'
                  : 'Sarvam STT/TTS Not Configured'
              }
            />
          ) : null}
        </div>
      </div>

      {sarvamStatus && !sarvamStatus.configured ? (
        <div className="border border-[#172C28]/15 bg-[#EBE7DD]/60 px-5 py-3 mb-6 text-xs text-[#4A5D59]">
          <strong className="text-[#172C28]">Voice Provider Notice:</strong>{' '}
          {sarvamStatus.reason} Real microphone capture and audio-level waveform remain active;
          spoken dictation uses local browser SpeechRecognition when supported, or use the
          multilingual input below to test live server-side Gemini + Safety orchestration.
        </div>
      ) : null}

      {micPermissionError ? (
        <div className="border border-[#B63D3D]/35 bg-[#F9EBEB] px-5 py-3.5 mb-6 flex items-start gap-3 text-xs text-[#172C28]">
          <AlertTriangle className="w-4 h-4 text-[#B63D3D] shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">Microphone Permission or Capture Notice</p>
            <p className="text-[#4A5D59] mt-0.5">{micPermissionError}</p>
          </div>
        </div>
      ) : null}

      {apiError ? (
        <div
          role="alert"
          className="border border-[#B63D3D]/40 bg-[#F9EBEB] px-5 py-4 mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 text-xs text-[#172C28]"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-4 h-4 text-[#B63D3D] shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-[#B63D3D]">Connection &amp; Service Recovery</p>
              <p className="text-[#172C28] mt-0.5 leading-relaxed">{apiError}</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {lastFailedUtterance ? (
              <button
                type="button"
                onClick={() => void sendUtterance(lastFailedUtterance, { skipUserAppend: true })}
                className="glass-btn inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium min-h-[38px]"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Retry Turn
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => void handleManualHumanHandoff()}
              className="glass-btn-danger-soft px-3 py-2 text-xs font-medium min-h-[38px]"
            >
              Connect Human Staff
            </button>
          </div>
        </div>
      ) : null}

      {voiceState === 'processing' ? (
        <div
          aria-live="polite"
          className="border border-[#174C43]/30 bg-[#DCE8DF]/55 px-5 py-3 mb-6 text-xs text-[#172C28] flex items-center justify-between gap-3"
        >
          <span>
            <strong>AURA Processing:</strong> {processingLabel}
          </span>
          <span className="font-mono text-[11px] text-[#174C43] tabular-nums">
            Server Safety + Orchestration Active
          </span>
        </div>
      ) : null}

      {requestingHuman ? (
        <div className="border border-[#174C43]/35 bg-[#DCE8DF]/55 px-5 py-3.5 mb-6 text-xs text-[#172C28]">
          <strong>Connecting to hospital staff...</strong> Dispatching structured handoff ticket to the live Staff Escalation Inbox.
        </div>
      ) : null}

      {liveSessionHandoff ? (
        <div
          className={`border px-5 py-4 mb-6 text-xs ${
            liveHandoffState === 'STAFF_CONNECTED'
              ? 'border-[#174C43] bg-[#DCE8DF]/65 text-[#172C28]'
              : liveHandoffState === 'RESOLVED'
              ? 'border-[#172C28]/20 bg-white text-[#172C28]'
              : 'border-[#B63D3D]/40 bg-[#F9EBEB] text-[#172C28]'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
            <span className="font-semibold flex items-center gap-2">
              <UserCheck className="w-4 h-4 shrink-0" />
              {liveHandoffState === 'PENDING'
                ? 'Staff assistance requested · Waiting for acknowledgment'
                : liveHandoffState === 'ACKNOWLEDGED'
                ? `Staff acknowledged (${liveSessionHandoff.acknowledgedByEmail || liveSessionHandoff.assignedStaffEmail || 'Hospital Staff'}) · Preparing conversation transfer`
                : liveHandoffState === 'STAFF_CONNECTED'
                ? `Staff member connected · Conversation transferred (${liveSessionHandoff.assignedStaffEmail || 'Verified Staff'})`
                : liveSessionHandoff.resolutionStatus === 'resolved_offline'
                ? 'Assistance completed (handled offline)'
                : 'Assistance completed · Control returned to AURA Receptionist'}
            </span>
            <span className="font-mono text-[11px] text-[#4A5D59]">
              Ticket {liveSessionHandoff.id} · {liveHandoffState}
            </span>
          </div>
          {liveHandoffState === 'PENDING' ? (
            <p className="text-[#4A5D59] leading-relaxed">
              Staff currently unavailable / no staff member has answered yet. If this is an urgent
              medical emergency, do not wait for staff acknowledgment: call{' '}
              <strong className="text-[#B63D3D]">112 / 108</strong> immediately or go directly to
              Emergency &amp; Trauma Bay (Gate 1) or Reception Desk A.
            </p>
          ) : liveHandoffState === 'STAFF_CONNECTED' ? (
            <p className="text-[#172C28] leading-relaxed">
              Autonomous AURA AI responses are paused. Verified human staff replies appear live in
              the conversation transcript below.
            </p>
          ) : liveSessionHandoff.resolutionNotes ? (
            <p className="text-[#4A5D59] leading-relaxed">
              Staff note: {liveSessionHandoff.resolutionNotes}
            </p>
          ) : null}
        </div>
      ) : handoffMessage ? (
        <div className="border border-[#B63D3D]/35 bg-[#F9EBEB] px-5 py-3.5 mb-6 text-xs text-[#172C28]">
          <strong>Staff assistance requested · Waiting for acknowledgment:</strong> {handoffMessage}
        </div>
      ) : null}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left: Real Audio Controls & Waveform */}
        <div className="lg:col-span-5 space-y-6">
          <div className="border border-[#172C28]/12 bg-white p-6">
            <div className="flex items-center justify-between gap-3 mb-5">
              <label htmlFor="voice-lang" className="text-xs font-semibold text-[#172C28]">
                Conversation Language
              </label>
              <span className="font-mono text-xs text-[#4A5D59] tabular-nums">
                State: {voiceState.toUpperCase()}
              </span>
            </div>

            <select
              id="voice-lang"
              value={language}
              onChange={(e) => setLanguage(e.target.value as LanguageMode)}
              className="w-full border border-[#172C28]/20 bg-[#F5F3ED] px-3 py-2.5 text-sm text-[#172C28] mb-6"
            >
              {(Object.keys(LANGUAGE_LABELS) as LanguageMode[]).map((mode) => (
                <option key={mode} value={mode}>
                  {LANGUAGE_LABELS[mode]}
                </option>
              ))}
            </select>

            {/* Real Audio Level Canvas */}
            <div className="border border-[#172C28]/12 bg-[#F5F3ED] p-4 mb-5">
              <div className="flex items-center justify-between text-xs text-[#4A5D59] mb-2">
                <span>Live Microphone Waveform</span>
                <span className="font-mono tabular-nums">
                  {conversationActive && !muted ? `${audioLevel}% RMS` : '0% (Inactive)'}
                </span>
              </div>
              <canvas
                ref={canvasRef}
                width={420}
                height={88}
                className="w-full h-22 block"
              />
            </div>

            {/* State Indicators */}
            <div className="grid grid-cols-3 gap-2 mb-6 text-center">
              {(['listening', 'processing', 'speaking'] as const).map((st) => {
                const active = voiceState === st;
                return (
                  <div
                    key={st}
                    className={`py-2 px-2 border text-xs font-medium capitalize ${
                      active
                        ? 'border-[#174C43] bg-[#DCE8DF] text-[#172C28]'
                        : 'border-[#172C28]/10 bg-[#F5F3ED]/60 text-[#4A5D59]'
                    }`}
                  >
                    {st === 'speaking' ? (
                      <span className="inline-flex items-center gap-1">
                        <Volume2 className="w-3.5 h-3.5" />
                        Speaking
                      </span>
                    ) : (
                      st
                    )}
                  </div>
                );
              })}
            </div>

            {/* Primary Voice Controls */}
            <div className="flex flex-wrap gap-3">
              {!conversationActive ? (
                <button
                  type="button"
                  onClick={startConversation}
                  className="glass-btn-primary flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-medium whitespace-nowrap"
                >
                  <Mic className="w-4 h-4" />
                  Start Conversation
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={toggleMute}
                    className={`flex-1 inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-medium whitespace-nowrap ${
                      muted ? 'glass-btn-danger-soft' : 'glass-btn'
                    }`}
                  >
                    {muted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                    {muted ? 'Unmute Mic' : 'Mute Mic'}
                  </button>
                  <button
                    type="button"
                    onClick={endConversation}
                    className="glass-btn-danger flex-1 inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-medium whitespace-nowrap"
                  >
                    <PhoneOff className="w-4 h-4" />
                    End Conversation
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Safety Boundary Notice */}
          <div className="border border-[#172C28]/12 bg-white/70 p-5">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#172C28] mb-2">
              <ShieldAlert className="w-4 h-4 text-[#174C43]" />
              <span>Active Clinical Safety Layer</span>
            </div>
            <p className="text-xs text-[#4A5D59] leading-relaxed">
              {latestSafety
                ? `Last check: [${latestSafety.safetyTier || 'ROUTINE'}] ${latestSafety.category.replace(/_/g, ' ')} -> ${latestSafety.requiredAction} (${latestSafety.screeningMode || 'deterministic'})`
                : 'Independent safety gate verifies every turn for emergency signs, diagnostic requests, ambiguous symptoms, or prompt manipulation.'}
            </p>
            <p className="text-[11px] text-[#4A5D59] mt-2 pt-2 border-t border-[#172C28]/10 leading-relaxed">
              Administrative operations assistant only — not a medical device, not clinically
              validated, and not guaranteed to detect every emergency. Call 112 / 108 in urgent
              emergencies.
            </p>
          </div>
        </div>

        {/* Right: Transcript & Multilingual Utterance Input */}
        <div className="lg:col-span-7 border border-[#172C28]/12 bg-white flex flex-col min-h-[540px]">
          <div className="px-6 py-4 border-b border-[#172C28]/12 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <h2 className="font-display text-2xl text-[#172C28]">Conversation Transcript</h2>
              {isStaffConnected ? (
                <StatusIndicator tone="connected" label="Human Staff Active · AI Paused" />
              ) : null}
            </div>
            <span className="font-mono text-xs text-[#4A5D59] tabular-nums">
              {displayTurns.length} turns
            </span>
          </div>

          <div className="flex-1 p-6 space-y-5 overflow-y-auto max-h-[460px]">
            {displayTurns.length === 0 ? (
              <div className="py-10 text-center">
                <p className="font-display text-2xl text-[#172C28] mb-2">
                  Ready for your inbound question.
                </p>
                <p className="text-xs text-[#4A5D59] max-w-md mx-auto mb-6 leading-relaxed">
                  Start microphone capture or try a sample English, Hindi, or Hinglish prompt to
                  exercise Gemini scheduling, knowledge grounding, and safety escalation.
                </p>
                <div className="flex flex-wrap justify-center gap-2">
                  {[
                    'Mujhe kal Dr. Arvind Mehta ke saath Cardiology slot check karna hai.',
                    'What are the ICU visiting hours and fasting prep rules?',
                    'I have severe chest pain and difficulty breathing.',
                    'Can you read my blood test report and tell me what medicine to take?',
                  ].map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => void sendUtterance(prompt)}
                      className="glass-btn-subtle text-left px-3 py-2 text-xs text-[#172C28]"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              displayTurns.map((turn) => (
                <div
                  key={turn.id}
                  className={`p-4 border ${
                    turn.speaker === 'staff_human'
                      ? 'border-2 border-[#174C43] bg-[#DCE8DF]/70'
                      : turn.speaker === 'system_safety'
                      ? 'border-[#B63D3D]/35 bg-[#F9EBEB]'
                      : turn.speaker === 'patient'
                      ? 'border-[#172C28]/12 bg-[#F5F3ED]'
                      : 'border-[#174C43]/20 bg-[#DCE8DF]/35'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs text-[#4A5D59] mb-1.5">
                    <span className="font-semibold text-[#172C28]">
                      {turn.speaker === 'staff_human'
                        ? `Verified Human Staff (${turn.staffLabel || 'Hospital Coordinator'})`
                        : turn.speaker === 'patient'
                        ? 'Caller'
                        : turn.speaker === 'system_safety'
                        ? 'Clinical Safety Gate'
                        : 'AURA Receptionist (AI)'}
                    </span>
                    <span className="font-mono tabular-nums">
                      {new Date(turn.timestamp).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                  <p className="text-sm text-[#172C28] leading-relaxed whitespace-pre-wrap">
                    {turn.text}
                  </p>

                  {turn.toolCalls && turn.toolCalls.length > 0 ? (
                    <div className="mt-3 pt-2.5 border-t border-[#172C28]/10 text-xs text-[#174C43] space-y-1">
                      {turn.toolCalls.map((tc, i) => (
                        <div key={`${tc.name}-${i}`} className="font-mono">
                          Tool: {tc.name} · {tc.summary}
                        </div>
                      ))}
                    </div>
                  ) : null}

                  {turn.citations && turn.citations.length > 0 ? (
                    <div className="mt-2 text-xs text-[#4A5D59]">
                      Grounded policy:{' '}
                      {turn.citations.map((c) => c.title).join(' · ')}
                    </div>
                  ) : null}
                </div>
              ))
            )}
          </div>

          {pendingConfirmation ? (
            <div className="mx-4 mb-3 border-2 border-[#174C43] bg-[#F5F3ED] p-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#174C43] mb-1">
                <ShieldCheck className="w-4 h-4" />
                <span>Explicit Patient Confirmation Required</span>
              </div>
              <p className="text-sm font-medium text-[#172C28] mb-1">
                {pendingConfirmation.summary}
              </p>
              <p className="text-[11px] font-mono text-[#4A5D59] mb-3">
                Confirmation ID: {pendingConfirmation.id}
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={confirmingAction}
                  onClick={() => void executePendingConfirmation()}
                  className="glass-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {confirmingAction ? 'Committing...' : 'Confirm Exact Action'}
                </button>
                <button
                  type="button"
                  disabled={confirmingAction}
                  onClick={() => setPendingConfirmation(null)}
                  className="glass-btn px-3 py-2 text-xs font-medium"
                >
                  Decline
                </button>
              </div>
            </div>
          ) : null}

          {/* Utterance Composer */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendUtterance(textInput);
            }}
            className="p-4 border-t border-[#172C28]/12 bg-[#F5F3ED]/60 flex gap-3"
          >
            <input
              type="text"
              value={textInput}
              onChange={(e) => setTextInput(e.target.value)}
              placeholder="Type or dictate in English, हिन्दी, or Hinglish..."
              className="flex-1 border border-[#172C28]/20 bg-white px-3.5 py-2.5 text-sm text-[#172C28]"
            />
            <button
              type="submit"
              disabled={voiceState === 'processing' || !textInput.trim()}
              className="glass-btn-primary inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium whitespace-nowrap"
            >
              <Send className="w-4 h-4" />
              Send
            </button>
          </form>
        </div>
      </div>

      {activeJourney ? (
        <div className="mt-8">
          <JourneyTimelinePanel
            journey={activeJourney}
            resumeSnapshot={resumeSnapshot}
            mode="patient"
            onToggleConsent={async (key: keyof ConsentFlags, nextValue: boolean) => {
              await updateJourneyConsent(activeJourney.patientId, { [key]: nextValue });
            }}
            onJumpToVerify={() => navigate('/patient/verify')}
          />
        </div>
      ) : null}
    </div>
  );
}
