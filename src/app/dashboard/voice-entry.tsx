"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { FinanceAccount, FinanceCategory } from "@/lib/finance/types";
import {
  parseVoiceMovement,
  type VoiceMovementDraft,
} from "@/lib/finance/voice";
import styles from "./dashboard.module.css";

type SpeechResult = {
  0: { transcript: string };
};

type SpeechResultEvent = {
  results: ArrayLike<SpeechResult>;
};

type SpeechErrorEvent = {
  error: string;
};

type SpeechRecognizer = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechResultEvent) => void) | null;
  onerror: ((event: SpeechErrorEvent) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
};

type SpeechRecognitionConstructor = new () => SpeechRecognizer;
type SpeechWindow = Window & {
  SpeechRecognition?: SpeechRecognitionConstructor;
  webkitSpeechRecognition?: SpeechRecognitionConstructor;
};

type VoiceEntryProps = {
  accounts: FinanceAccount[];
  categories: FinanceCategory[];
  today: string;
  selectedAccountId: string;
  selectedCategoryId: string;
  onApply: (draft: VoiceMovementDraft) => void;
};

function subscribeToVoiceSupport() {
  return () => {};
}

function getVoiceSupport() {
  if (typeof window === "undefined") return false;
  const speechWindow = window as SpeechWindow;
  return Boolean(speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition);
}

export function VoiceEntry({
  accounts,
  categories,
  today,
  selectedAccountId,
  selectedCategoryId,
  onApply,
}: VoiceEntryProps) {
  const [transcript, setTranscript] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [isListening, setIsListening] = useState(false);
  const supportsRecognition = useSyncExternalStore(
    subscribeToVoiceSupport,
    getVoiceSupport,
    () => false,
  );
  const recognitionRef = useRef<SpeechRecognizer | null>(null);
  const transcriptInput = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    return () => recognitionRef.current?.abort();
  }, []);

  function applyTranscript(value: string) {
    const result = parseVoiceMovement(
      value,
      accounts,
      categories,
      today,
      selectedAccountId,
      selectedCategoryId,
    );
    if (!result.draft) {
      setMessage(result.error);
      return;
    }

    onApply(result.draft);
    const reminders = [
      result.matchedCategory ? null : "revisa la categoría",
      result.matchedAccount ? null : "revisa la cuenta",
    ].filter((reminder): reminder is string => reminder !== null);
    setMessage(
      reminders.length
        ? `Formulario completado. No detecté ${reminders.join(" ni ")}; compruébalo antes de guardar.`
        : "Formulario completado. Revisa los datos antes de guardar.",
    );
  }

  function toggleRecognition() {
    if (!supportsRecognition) {
      transcriptInput.current?.focus();
      setMessage(
        "El reconocimiento directo no está disponible. Usa el micrófono del teclado o el dictado del sistema y luego completa el formulario.",
      );
      return;
    }

    if (isListening) {
      recognitionRef.current?.stop();
      return;
    }

    if (!window.isSecureContext) {
      transcriptInput.current?.focus();
      setMessage(
        "El micrófono directo requiere una conexión segura (HTTPS). Puedes usar el dictado del teclado.",
      );
      return;
    }

    const speechWindow = window as SpeechWindow;
    const Recognition =
      speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition;
    if (!Recognition) {
      transcriptInput.current?.focus();
      setMessage("Usa el micrófono del teclado o el dictado del sistema para escribir la frase.");
      return;
    }

    const recognition = new Recognition();
    let receivedResult = false;
    let recognitionFailed = false;
    recognition.lang = "es-CO";
    recognition.interimResults = false;
    recognition.continuous = false;
    recognition.maxAlternatives = 1;
    recognition.onresult = (event) => {
      const value = Array.from(event.results, (result) => result[0].transcript).join(" ").trim();
      receivedResult = Boolean(value);
      setTranscript(value);
      if (value) applyTranscript(value);
    };
    recognition.onerror = (event) => {
      recognitionFailed = true;
      const reason =
        event.error === "not-allowed"
          ? "El navegador bloqueó el micrófono. Permítelo en la configuración de este sitio y recarga, o usa el dictado del teclado."
          : event.error === "no-speech"
            ? "No detecté voz. Inténtalo otra vez o dicta en el campo de texto."
            : event.error === "network"
              ? "El servicio de reconocimiento no está disponible. Revisa tu conexión o usa el dictado del teclado."
              : event.error === "language-not-supported"
                ? "El navegador no tiene disponible español (Colombia). Usa el dictado del teclado."
                : event.error === "audio-capture"
                  ? "No se encontró un micrófono disponible. Usa el dictado del teclado."
                  : "No se pudo transcribir. Revisa los permisos o usa el dictado del teclado.";
      setMessage(reason);
      setIsListening(false);
      transcriptInput.current?.focus();
    };
    recognition.onend = () => {
      setIsListening(false);
      if (!receivedResult && !recognitionFailed) {
        setMessage("No se recibió ninguna transcripción. Inténtalo otra vez o usa el dictado del teclado.");
      }
    };
    recognitionRef.current = recognition;

    try {
      setMessage("Escuchando… Di el tipo, valor, descripción y, si quieres, cuenta y categoría.");
      setIsListening(true);
      recognition.start();
    } catch {
      recognitionRef.current = null;
      setIsListening(false);
      setMessage("No se pudo iniciar el micrófono. Revisa los permisos y usa el dictado del teclado como alternativa.");
      transcriptInput.current?.focus();
    }
  }

  return (
    <section className={styles.voicePanel} aria-label="Completar movimiento por voz">
      <div className={styles.voiceHeading}>
        <div>
          <p className={styles.eyebrow}>NOTA DE VOZ</p>
          <h3>Completa el formulario hablando</h3>
        </div>
        <button
          className={styles.voiceButton}
          type="button"
          onClick={toggleRecognition}
          aria-pressed={supportsRecognition ? isListening : undefined}
        >
          {supportsRecognition
            ? isListening
              ? "Detener"
              : "Grabar una frase"
            : "Dictar con teclado"}
        </button>
      </div>
      <label className={styles.field}>
        <span>Frase del movimiento</span>
        <textarea
          ref={transcriptInput}
          value={transcript}
          onChange={(event) => setTranscript(event.target.value)}
          rows={2}
          lang="es-CO"
          enterKeyHint="done"
          placeholder="Ej. Gasto 36 mil en gasolina, categoría Transporte, cuenta Efectivo, ayer"
        />
      </label>
      <p className={styles.voiceHint}>
        {supportsRecognition
          ? "También puedes revisar o corregir la transcripción antes de interpretarla. Si el micrófono falla, usa el dictado del teclado; en iPhone, actívalo en Ajustes > General > Teclado."
          : "En iPhone, toca el micrófono del teclado para dictar; si no aparece, actívalo en Ajustes > General > Teclado. En otros dispositivos, usa el dictado del sistema o el teclado."}
        {" "}Finora no envía audio a su servidor ni usa IA generativa. El reconocimiento del navegador puede requerir conexión.
      </p>
      <button
        className={styles.voiceApplyButton}
        type="button"
        onClick={() => applyTranscript(transcript)}
        disabled={!transcript.trim()}
      >
        Completar formulario
      </button>
      {message && (
        <p className={styles.formMessage} role="status">
          {message}
        </p>
      )}
    </section>
  );
}
