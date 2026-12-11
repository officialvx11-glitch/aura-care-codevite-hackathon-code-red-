import type { LanguageMode } from '../../shared/types.ts';

export interface VoiceProviderStatus {
  provider: 'sarvam';
  configured: boolean;
  status: 'connected' | 'not_connected';
  capabilities: {
    streamingStt: boolean;
    tts: boolean;
    languages: LanguageMode[];
  };
  reason?: string;
}

export interface SttResult {
  transcript: string;
  languageCode: string;
  provider: 'sarvam';
}

export interface TtsResult {
  audioBase64: string;
  mimeType: string;
  provider: 'sarvam';
}

export interface VoiceProvider {
  getStatus(): VoiceProviderStatus;
  transcribeAudio(audioBase64: string, mimeType: string, language: LanguageMode): Promise<SttResult>;
  synthesizeSpeech(text: string, language: LanguageMode): Promise<TtsResult>;
}

export class SarvamVoiceProvider implements VoiceProvider {
  private readonly apiKey: string | undefined;

  constructor(apiKey?: string) {
    const trimmed = apiKey?.trim();
    this.apiKey = trimmed && trimmed.length > 0 ? trimmed : undefined;
  }

  getStatus(): VoiceProviderStatus {
    const configured = Boolean(this.apiKey);
    return {
      provider: 'sarvam',
      configured,
      status: configured ? 'connected' : 'not_connected',
      capabilities: {
        streamingStt: configured,
        tts: configured,
        languages: ['en', 'hi', 'en-hi'],
      },
      reason: configured
        ? undefined
        : 'SARVAM_API_KEY is not configured in server environment secrets.',
    };
  }

  async transcribeAudio(
    audioBase64: string,
    mimeType: string,
    language: LanguageMode
  ): Promise<SttResult> {
    if (!this.apiKey) {
      throw new VoiceProviderNotConnectedError(
        'Sarvam Speech-to-Text is not connected (SARVAM_API_KEY missing).'
      );
    }

    const buffer = Buffer.from(audioBase64, 'base64');
    const formData = new FormData();
    const blob = new Blob([buffer], { type: mimeType || 'audio/webm' });
    formData.append('file', blob, 'utterance.webm');
    formData.append('model', 'saarika:v2');
    formData.append(
      'language_code',
      language === 'hi' ? 'hi-IN' : language === 'en-hi' ? 'unknown' : 'en-IN'
    );

    const response = await fetch('https://api.sarvam.ai/speech-to-text', {
      method: 'POST',
      headers: {
        'api-subscription-key': this.apiKey,
      },
      body: formData,
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Sarvam STT failed (${response.status}): ${errorText}`);
    }

    const data = (await response.json()) as { transcript?: string; language_code?: string };
    return {
      transcript: data.transcript ?? '',
      languageCode: data.language_code ?? 'en-IN',
      provider: 'sarvam',
    };
  }

  async synthesizeSpeech(text: string, language: LanguageMode): Promise<TtsResult> {
    if (!this.apiKey) {
      throw new VoiceProviderNotConnectedError(
        'Sarvam Text-to-Speech is not connected (SARVAM_API_KEY missing).'
      );
    }

    const targetLanguageCode = language === 'hi' || language === 'en-hi' ? 'hi-IN' : 'en-IN';
    const response = await fetch('https://api.sarvam.ai/text-to-speech', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'api-subscription-key': this.apiKey,
      },
      body: JSON.stringify({
        inputs: [text.slice(0, 500)],
        target_language_code: targetLanguageCode,
        speaker: 'anushka',
        model: 'bulbul:v2',
        enable_preprocessing: true,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Sarvam TTS failed (${response.status}): ${errorText}`);
    }

    const data = (await response.json()) as { audios?: string[] };
    const audioBase64 = data.audios?.[0];
    if (!audioBase64) {
      throw new Error('Sarvam TTS returned no audio payload.');
    }

    return {
      audioBase64,
      mimeType: 'audio/wav',
      provider: 'sarvam',
    };
  }
}

export class VoiceProviderNotConnectedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'VoiceProviderNotConnectedError';
  }
}

export function createVoiceProvider(): VoiceProvider {
  return new SarvamVoiceProvider(process.env.SARVAM_API_KEY);
}
