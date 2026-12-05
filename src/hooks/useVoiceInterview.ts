"use client";

import { useCallback, useEffect, useRef, useState } from "react";

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

function selectPreferredVoice(): SpeechSynthesisVoice | null {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    return null;
  }
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;

  const preferredNames = [
    "Google US English",
    "Samantha",
    "Daniel",
    "Alex",
    "Karen",
    "Microsoft Aria",
    "Microsoft Guy",
    "Google UK English Male",
    "Google UK English Female",
  ];

  for (const name of preferredNames) {
    const match = voices.find((v) =>
      v.name.toLowerCase().includes(name.toLowerCase()),
    );
    if (match) return match;
  }

  return (
    voices.find((v) => v.lang.startsWith("en-US")) ||
    voices.find((v) => v.lang.startsWith("en")) ||
    voices[0]
  );
}

export interface UseVoiceInterviewOptions {
  handsFree: boolean;
  isMuted: boolean;
  speechRate: number;
  silenceTimeoutMs?: number;
  onFinalUtterance: (text: string) => void;
}

export function useVoiceInterview({
  handsFree,
  isMuted,
  speechRate,
  silenceTimeoutMs = 2300,
  onFinalUtterance,
}: UseVoiceInterviewOptions) {
  const [speechRecognitionSupported, setSpeechRecognitionSupported] =
    useState(true);
  const [micPermission, setMicPermission] = useState<
    "idle" | "granted" | "denied"
  >("idle");
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [micLevel, setMicLevel] = useState(0);
  const [liveTranscript, setLiveTranscript] = useState("");
  const [ttsProvider, setTtsProvider] = useState<"checking" | "elevenlabs" | "browser">(
    "checking",
  );

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const finalBufferRef = useRef("");
  const interimBufferRef = useRef("");
  const silenceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const intentionalStopRef = useRef(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioUrlRef = useRef<string | null>(null);
  const preferBrowserTTSRef = useRef(false);

  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRafRef = useRef<number | null>(null);

  const onFinalUtteranceRef = useRef(onFinalUtterance);
  onFinalUtteranceRef.current = onFinalUtterance;

  const handsFreeRef = useRef(handsFree);
  handsFreeRef.current = handsFree;

  const isMutedRef = useRef(isMuted);
  isMutedRef.current = isMuted;

  const speechRateRef = useRef(speechRate);
  speechRateRef.current = speechRate;

  useEffect(() => {
    setSpeechRecognitionSupported(Boolean(getSpeechRecognitionCtor()));
    // Trigger browser voice list warm-up
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.getVoices();
    }
  }, []);

  const clearSilenceTimer = useCallback(() => {
    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
  }, []);

  const stopAudioMeter = useCallback(() => {
    if (analyserRafRef.current !== null) {
      cancelAnimationFrame(analyserRafRef.current);
      analyserRafRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
    if (audioContextRef.current) {
      audioContextRef.current.close().catch(() => {});
      audioContextRef.current = null;
    }
    setMicLevel(0);
  }, []);

  const startAudioMeter = useCallback(async () => {
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      return false;
    }
    try {
      stopAudioMeter();
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      setMicPermission("granted");

      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;

      if (!AudioCtx) return true;

      const ctx = new AudioCtx();
      audioContextRef.current = ctx;
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);

      const dataArray = new Uint8Array(analyser.frequencyBinCount);
      const tick = () => {
        analyser.getByteFrequencyData(dataArray);
        let sum = 0;
        for (let i = 0; i < dataArray.length; i++) {
          sum += dataArray[i];
        }
        const avg = sum / dataArray.length;
        setMicLevel(Math.min(1, avg / 75));
        analyserRafRef.current = requestAnimationFrame(tick);
      };
      tick();
      return true;
    } catch {
      setMicPermission("denied");
      return false;
    }
  }, [stopAudioMeter]);

  const requestMicPermission = useCallback(async () => {
    const ok = await startAudioMeter();
    return ok;
  }, [startAudioMeter]);

  const stopListening = useCallback(
    (submitAccumulated = false) => {
      clearSilenceTimer();
      intentionalStopRef.current = true;

      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // ignore if already stopped
        }
        recognitionRef.current = null;
      }

      stopAudioMeter();
      setIsListening(false);

      const combined = `${finalBufferRef.current} ${interimBufferRef.current}`
        .replace(/\s+/g, " ")
        .trim();

      finalBufferRef.current = "";
      interimBufferRef.current = "";
      setLiveTranscript("");

      if (submitAccumulated && combined.length > 0) {
        onFinalUtteranceRef.current(combined);
      }
    },
    [clearSilenceTimer, stopAudioMeter],
  );

  const startListening = useCallback(async () => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setSpeechRecognitionSupported(false);
      return false;
    }

    // Stop any previous session first
    stopListening(false);

    const micOk = await startAudioMeter();
    if (!micOk) return false;

    const recognition = new Ctor();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = "en-US";

    intentionalStopRef.current = false;
    finalBufferRef.current = "";
    interimBufferRef.current = "";
    setLiveTranscript("");

    recognition.onresult = (event: SpeechRecognitionEventLike) => {
      let interim = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        const transcriptPart = result[0]?.transcript || "";
        if (result.isFinal) {
          finalBufferRef.current = `${finalBufferRef.current} ${transcriptPart}`.trim();
        } else {
          interim += transcriptPart;
        }
      }
      interimBufferRef.current = interim.trim();

      const combined = `${finalBufferRef.current} ${interimBufferRef.current}`
        .replace(/\s+/g, " ")
        .trim();
      setLiveTranscript(combined);

      // Hands-free auto-submit after natural pause once candidate has spoken
      if (handsFreeRef.current && combined.length > 0) {
        clearSilenceTimer();
        silenceTimerRef.current = setTimeout(() => {
          stopListening(true);
        }, silenceTimeoutMs);
      }
    };

    recognition.onerror = (event: SpeechRecognitionErrorEventLike) => {
      if (event.error === "not-allowed" || event.error === "service-not-allowed") {
        setMicPermission("denied");
        stopListening(false);
      } else if (event.error !== "no-speech" && event.error !== "aborted") {
        console.warn("Speech recognition error:", event.error);
      }
    };

    recognition.onend = () => {
      if (!intentionalStopRef.current && recognitionRef.current === recognition) {
        // Browser auto-stopped recognition due to silence — either submit or restart
        const combined = `${finalBufferRef.current} ${interimBufferRef.current}`
          .replace(/\s+/g, " ")
          .trim();
        if (handsFreeRef.current && combined.length > 0) {
          stopListening(true);
        } else {
          try {
            recognition.start();
          } catch {
            stopListening(false);
          }
        }
      }
    };

    try {
      recognitionRef.current = recognition;
      recognition.start();
      setIsListening(true);
      return true;
    } catch {
      stopListening(false);
      return false;
    }
  }, [clearSilenceTimer, silenceTimeoutMs, startAudioMeter, stopListening]);

  const stopSpeaking = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.src = "";
      audioRef.current = null;
    }
    if (audioUrlRef.current) {
      URL.revokeObjectURL(audioUrlRef.current);
      audioUrlRef.current = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
  }, []);

  const speakWithBrowser = useCallback((text: string): Promise<void> => {
    return new Promise((resolve) => {
      if (typeof window === "undefined" || !("speechSynthesis" in window)) {
        resolve();
        return;
      }

      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      const voice = selectPreferredVoice();
      if (voice) utterance.voice = voice;
      utterance.lang = "en-US";
      utterance.rate = speechRateRef.current;
      utterance.pitch = 1.0;

      utterance.onend = () => {
        setIsSpeaking(false);
        resolve();
      };
      utterance.onerror = () => {
        setIsSpeaking(false);
        resolve();
      };

      setTtsProvider("browser");
      setIsSpeaking(true);
      window.speechSynthesis.speak(utterance);
    });
  }, []);

  const speak = useCallback(
    async (text: string): Promise<void> => {
      stopSpeaking();
      if (isMutedRef.current || !text.trim()) {
        return;
      }

      // Attempt ElevenLabs neural TTS first unless already determined unavailable
      if (!preferBrowserTTSRef.current) {
        try {
          const response = await fetch("/api/ai-interview/speak", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ text }),
          });

          if (response.status === 200) {
            const blob = await response.blob();
            const url = URL.createObjectURL(blob);
            audioUrlRef.current = url;
            const audio = new Audio(url);
            audio.playbackRate = speechRateRef.current;
            audioRef.current = audio;

            setTtsProvider("elevenlabs");
            setIsSpeaking(true);

            await new Promise<void>((resolve) => {
              audio.onended = () => {
                setIsSpeaking(false);
                resolve();
              };
              audio.onerror = () => {
                setIsSpeaking(false);
                resolve();
              };
              audio.play().catch(() => {
                setIsSpeaking(false);
                resolve();
              });
            });

            if (audioUrlRef.current === url) {
              URL.revokeObjectURL(url);
              audioUrlRef.current = null;
            }
            return;
          }

          if (response.status === 204) {
            preferBrowserTTSRef.current = true;
          }
        } catch {
          preferBrowserTTSRef.current = true;
        }
      }

      await speakWithBrowser(text);
    },
    [speakWithBrowser, stopSpeaking],
  );

  const cleanup = useCallback(() => {
    stopListening(false);
    stopSpeaking();
  }, [stopListening, stopSpeaking]);

  useEffect(() => {
    return () => {
      cleanup();
    };
  }, [cleanup]);

  return {
    speechRecognitionSupported,
    micPermission,
    requestMicPermission,
    isListening,
    isSpeaking,
    micLevel,
    liveTranscript,
    ttsProvider,
    speak,
    stopSpeaking,
    startListening,
    stopListening,
    cleanup,
  };
}
