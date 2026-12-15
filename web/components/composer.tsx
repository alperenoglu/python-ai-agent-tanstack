"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowUp, Mic, MicOff, Plus } from "lucide-react";

// Minimal typings for the Web Speech API (not in TypeScript's DOM lib).
interface SpeechAlternative {
  transcript: string;
}
interface SpeechResult {
  isFinal: boolean;
  length: number;
  0: SpeechAlternative;
}
interface SpeechResultList {
  length: number;
  [index: number]: SpeechResult;
}
interface SpeechEvent {
  resultIndex: number;
  results: SpeechResultList;
}
interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start(): void;
  stop(): void;
  onresult: ((event: SpeechEvent) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
}
type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechRecognition(): SpeechRecognitionCtor | undefined {
  if (typeof window === "undefined") return undefined;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
}

interface ComposerProps {
  onSubmit: (text: string) => void;
  disabled?: boolean;
  autoFocus?: boolean;
}

/**
 * The pill-shaped input bar: attach button on the left, mic / send on the
 * right. Enter sends, Shift+Enter breaks. The mic button requests microphone
 * access and live-transcribes speech into the input.
 */
export default function Composer({
  onSubmit,
  disabled = false,
  autoFocus = false,
}: ComposerProps) {
  const [value, setValue] = useState("");
  const [recording, setRecording] = useState(false);
  const [voiceHint, setVoiceHint] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const baseValueRef = useRef("");

  // Auto-grow up to ~8 lines.
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 200)}px`;
  }, [value]);

  useEffect(() => {
    if (autoFocus) textareaRef.current?.focus();
  }, [autoFocus]);

  // Stop any active recording when the composer unmounts.
  useEffect(() => {
    return () => recognitionRef.current?.stop();
  }, []);

  const showHint = (message: string) => {
    setVoiceHint(message);
    setTimeout(() => setVoiceHint(null), 4000);
  };

  const stopRecording = () => {
    recognitionRef.current?.stop();
    recognitionRef.current = null;
    setRecording(false);
  };

  const startRecording = () => {
    const Recognition = getSpeechRecognition();
    if (!Recognition) {
      showHint("Voice input isn't supported in this browser.");
      return;
    }

    const recognition = new Recognition();
    recognition.lang = navigator.language || "en-US";
    recognition.continuous = true;
    recognition.interimResults = true;
    baseValueRef.current = value;

    recognition.onresult = (event) => {
      let transcript = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        transcript += event.results[i][0].transcript;
      }
      setValue(`${baseValueRef.current}${baseValueRef.current ? " " : ""}${transcript.trim()}`);
    };
    recognition.onerror = (event) => {
      if (event.error === "not-allowed" || event.error === "service-not-allowed") {
        showHint("Microphone access was denied. Allow it in your browser settings.");
      } else if (event.error !== "aborted" && event.error !== "no-speech") {
        showHint(`Voice input error: ${event.error}`);
      }
    };
    recognition.onend = () => {
      recognitionRef.current = null;
      setRecording(false);
    };

    recognitionRef.current = recognition;
    setRecording(true);
    try {
      recognition.start(); // Triggers the browser's microphone permission prompt.
    } catch {
      recognitionRef.current = null;
      setRecording(false);
      showHint("Couldn't start voice input.");
    }
  };

  const toggleRecording = () => {
    if (recording) stopRecording();
    else startRecording();
  };

  const submit = () => {
    const text = value.trim();
    if (!text || disabled) return;
    if (recording) stopRecording();
    onSubmit(text);
    setValue("");
  };

  return (
    <div>
      <div className="rounded-[28px] border border-[#303030] bg-[#1e1e1e] px-3.5 pb-2.5 pt-3 shadow-2xl transition-colors focus-within:border-[#4a4a4a]">
        <textarea
          ref={textareaRef}
          rows={1}
          value={value}
          onChange={(event) => setValue(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault();
              submit();
            }
          }}
          placeholder={recording ? "Listening…" : "Ask anything"}
          className="max-h-[200px] w-full resize-none bg-transparent px-1.5 py-1 text-[15px] leading-6 text-[#ececec] outline-none placeholder:text-[#8e8e8e]"
        />

        <div className="mt-1.5 flex items-center gap-2">
          <button
            type="button"
            title="Attach files"
            aria-label="Attach files"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#2a2a2a] text-[#ececec] transition-colors hover:bg-[#3a3a3a]"
          >
            <Plus size={16} strokeWidth={2} />
          </button>

          <div className="ml-auto flex items-center gap-2">
            <button
              type="button"
              onClick={toggleRecording}
              title={recording ? "Stop listening" : "Voice input"}
              aria-label={recording ? "Stop voice input" : "Start voice input"}
              aria-pressed={recording}
              className={`flex h-8 w-8 items-center justify-center rounded-full transition-colors ${
                recording
                  ? "animate-pulse bg-[#3b82f6] text-white"
                  : "text-[#b4b4b4] hover:bg-[#2a2a2a] hover:text-[#ececec]"
              }`}
            >
              {recording ? <MicOff size={16} strokeWidth={2} /> : <Mic size={16} strokeWidth={2} />}
            </button>
            <button
              type="button"
              onClick={submit}
              disabled={disabled || !value.trim()}
              title="Send"
              aria-label="Send message"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#3b82f6] text-white transition-colors hover:bg-[#4c8df6] disabled:bg-[#2a2a2a] disabled:text-[#8e8e8e]"
            >
              <ArrowUp size={16} strokeWidth={2.5} />
            </button>
          </div>
        </div>
      </div>
      {voiceHint && <p className="mt-2 px-2 text-xs text-[#8e8e8e]">{voiceHint}</p>}
    </div>
  );
}
