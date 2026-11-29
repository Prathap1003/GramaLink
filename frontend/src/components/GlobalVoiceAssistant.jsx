import {
  Check,
  Loader2,
  MessageSquare,
  Mic,
  MicOff,
  Send,
  Square,
  Volume2,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useApp } from '../context/AppContext';
import {
  createSpeechRecognizer,
  getSpeechErrorMessage,
  interpretNaturalVoice,
  isSpeechRecognitionSupported,
  speakText,
  stopSpeaking,
} from '../services/voiceService';
import './GlobalVoiceAssistant.css';

const STATE_LABELS = {
  en: {
    idle: 'Ready',
    listening: 'Listening…',
    processing: 'Understanding…',
    executing: 'Applying…',
    speaking: 'Speaking…',
    clarify: 'Needs Detail',
    error: 'Attention',
  },
  te: {
    idle: 'సిద్ధం',
    listening: 'వింటున్నాము…',
    processing: 'అర్థం చేసుకుంటున్నాము…',
    executing: 'అమలు చేస్తున్నాము…',
    speaking: 'మాట్లాడుతున్నాము…',
    clarify: 'వివరం కావాలి',
    error: 'సూచన',
  },
};

export default function GlobalVoiceAssistant() {
  const {
    language,
    toggleLanguage,
    t,
    lastFocusedField,
    buildUiContextSnapshot,
    interpretVoiceRemote,
    executeVoicePlan,
    executeConfirmedVoiceOperation,
    voiceConversation,
    setVoiceConversation,
    setVoiceFeedback,
    showToast,
  } = useApp();

  const [isOpen, setIsOpen] = useState(false);
  const [assistantState, setAssistantState] = useState('idle'); // idle | listening | processing | executing | speaking | clarify | error
  const [transcript, setTranscript] = useState('');
  const [interimTranscript, setInterimTranscript] = useState('');
  const [assistantReply, setAssistantReply] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [fallbackInput, setFallbackInput] = useState('');
  const [pendingConfirmation, setPendingConfirmation] = useState(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  const recognizerRef = useRef(null);
  const sessionActiveRef = useRef(false);
  const sessionIdRef = useRef(0);
  const manualStopRef = useRef(false);
  const lastSpeechResultRef = useRef({ text: '', sessionId: 0, at: 0 });

  useEffect(() => {
    return () => {
      sessionActiveRef.current = false;
      manualStopRef.current = true;
      stopSpeaking();
      if (recognizerRef.current) {
        try {
          recognizerRef.current.abort();
        } catch {
          // Ignore cleanup errors
        }
        recognizerRef.current = null;
      }
    };
  }, []);

  const speechSupported = isSpeechRecognitionSupported();
  const labels = STATE_LABELS[language] || STATE_LABELS.en;
  const isListening = assistantState === 'listening';

  const speakAndSetState = (replyText) => {
    if (!replyText) {
      setAssistantState('idle');
      return;
    }
    setAssistantState('speaking');
    speakText(replyText, language === 'te' ? 'te-IN' : 'en-IN', {
      onEnd: () => {
        setAssistantState((prev) => (prev === 'speaking' ? 'idle' : prev));
      },
    });
    // Safety timer in case headless/muted browser doesn't fire SpeechSynthesis onend
    setTimeout(() => {
      setAssistantState((prev) => (prev === 'speaking' ? 'idle' : prev));
    }, Math.min(7000, Math.max(1800, replyText.length * 65)));
  };

  const processNaturalUtterance = async (rawText, { fromSpeech = false, sessionId = null } = {}) => {
    const clean = String(rawText || '').trim();
    if (!clean) return;

    if (fromSpeech) {
      const now = Date.now();
      const prev = lastSpeechResultRef.current;
      if (prev.text === clean && (prev.sessionId === sessionId || now - prev.at < 1500)) {
        return;
      }
      lastSpeechResultRef.current = { text: clean, sessionId: sessionId || 0, at: now };
    }

    setErrorMessage('');
    setInterimTranscript('');
    setTranscript(clean);
    setPendingConfirmation(null);
    setAssistantState('processing');

    try {
      const uiContext = buildUiContextSnapshot();
      const plan = await interpretNaturalVoice({
        transcript: clean,
        language,
        uiContext,
        conversationHistory: voiceConversation.slice(-6),
        interpretRemote: interpretVoiceRemote,
      });

      setAssistantState('executing');
      const { spokenSummary, pendingConfirmation: nextConfirm } = await executeVoicePlan(plan, clean);
      const replyText =
        spokenSummary ||
        (language === 'te' ? plan.replyTe || plan.reply : plan.reply || plan.replyTe) ||
        '';

      if (plan.aiUnavailable) {
        setAssistantReply('');
        setErrorMessage(replyText);
        setVoiceFeedback({ transcript: clean, message: '', error: replyText });
        setAssistantState('error');
        return;
      }

      setAssistantReply(replyText);
      setVoiceFeedback({ transcript: clean, message: replyText, error: '' });
      setVoiceConversation((prev) =>
        [...prev, { role: 'user', text: clean }, ...(replyText ? [{ role: 'assistant', text: replyText }] : [])].slice(-10)
      );

      if (nextConfirm) {
        setPendingConfirmation(nextConfirm);
      }

      if (plan.needsClarification && (!plan.actions || plan.actions.every((a) => a.type === 'CLARIFY'))) {
        setAssistantState('clarify');
        speakText(replyText, language === 'te' ? 'te-IN' : 'en-IN');
        return;
      }

      speakAndSetState(replyText);
    } catch (err) {
      const msg = err?.message || 'Unable to process voice request.';
      setErrorMessage(msg);
      setAssistantState('error');
    }
  };

  const stopActiveRecognizer = () => {
    manualStopRef.current = true;
    sessionActiveRef.current = false;
    if (recognizerRef.current) {
      try {
        recognizerRef.current.stop();
      } catch {
        try {
          recognizerRef.current.abort();
        } catch {
          // Ignore stop errors
        }
      }
    }
    setAssistantState((prev) => (prev === 'listening' ? 'idle' : prev));
  };

  const startListening = () => {
    setErrorMessage('');
    stopSpeaking();

    if (!speechSupported) {
      setErrorMessage(t.voice.unsupported);
      setAssistantState('error');
      return;
    }

    if (recognizerRef.current) {
      try {
        recognizerRef.current.abort();
      } catch {
        // Ignore cleanup errors
      }
      recognizerRef.current = null;
    }

    sessionIdRef.current += 1;
    const currentSessionId = sessionIdRef.current;
    manualStopRef.current = false;
    sessionActiveRef.current = true;
    setInterimTranscript('');

    const recognizer = createSpeechRecognizer({
      lang: language === 'te' ? 'te-IN' : 'en-IN',
      interimResults: true,
      onInterim: (partialText) => {
        if (currentSessionId !== sessionIdRef.current || !sessionActiveRef.current) return;
        setFallbackInput(partialText);
        setInterimTranscript(partialText);
        setTranscript(partialText);
      },
      onResult: (finalText) => {
        if (currentSessionId !== sessionIdRef.current || !sessionActiveRef.current) return;
        sessionActiveRef.current = false;
        setInterimTranscript('');
        setFallbackInput(finalText);
        processNaturalUtterance(finalText, { fromSpeech: true, sessionId: currentSessionId });
      },
      onError: (err) => {
        if (currentSessionId !== sessionIdRef.current) return;
        sessionActiveRef.current = false;
        setInterimTranscript('');
        if (manualStopRef.current && err === 'aborted') {
          setAssistantState('idle');
          return;
        }
        const msg = getSpeechErrorMessage(err, language);
        if (msg) {
          setErrorMessage(msg);
          setAssistantState('error');
        } else {
          setAssistantState('idle');
        }
      },
      onEnd: () => {
        if (currentSessionId !== sessionIdRef.current) return;
        sessionActiveRef.current = false;
        setInterimTranscript('');
        setAssistantState((prev) => (prev === 'listening' ? 'idle' : prev));
      },
    });

    if (recognizer) {
      recognizerRef.current = recognizer;
      setAssistantState('listening');
      try {
        recognizer.start();
      } catch {
        sessionActiveRef.current = false;
        setErrorMessage(getSpeechErrorMessage('speech_error', language));
        setAssistantState('error');
      }
    } else {
      sessionActiveRef.current = false;
      setErrorMessage(t.voice.unsupported);
      setAssistantState('error');
    }
  };

  const handleFabClick = () => {
    if (!isOpen) {
      setIsOpen(true);
      if (speechSupported) {
        startListening();
      }
      return;
    }
    if (isListening || sessionActiveRef.current) {
      stopActiveRecognizer();
    } else {
      setIsOpen(false);
    }
  };

  const handleToggleMic = () => {
    if (isListening || sessionActiveRef.current) {
      stopActiveRecognizer();
    } else {
      startListening();
    }
  };

  const handleTextSubmit = (e) => {
    e.preventDefault();
    if (!fallbackInput.trim()) return;
    const text = fallbackInput.trim();
    setFallbackInput('');
    processNaturalUtterance(text, { fromSpeech: false });
  };

  const handleConfirmOperation = async () => {
    if (!pendingConfirmation) return;
    setConfirmBusy(true);
    setErrorMessage('');
    try {
      const doneMsg = await executeConfirmedVoiceOperation(pendingConfirmation);
      setPendingConfirmation(null);
      setAssistantReply(doneMsg);
      showToast(doneMsg);
      speakAndSetState(doneMsg);
    } catch (err) {
      setErrorMessage(err.message || 'Could not complete action.');
      setAssistantState('error');
    } finally {
      setConfirmBusy(false);
    }
  };

  const previewText = isListening ? interimTranscript : transcript;

  return (
    <div className="gva-root" data-voice-assistant-root="true">
      {isOpen && (
        <section
          className={`gva-drawer gva-state--${assistantState}`}
          data-testid="global-voice-drawer"
          aria-label="Global AI Voice Assistant"
        >
          <div className="gva-drawer__header">
            <div className="gva-drawer__title-row">
              <span className={`gva-status-badge gva-status-badge--${assistantState}`} data-testid="voice-state-badge">
                {assistantState === 'listening' && <span className="gva-pulse-dot" aria-hidden="true" />}
                {assistantState === 'processing' && <Loader2 size={12} className="gva-spin" />}
                {assistantState === 'speaking' && <Volume2 size={12} />}
                <span>{labels[assistantState] || labels.idle}</span>
              </span>

              <div className="segmented-bar gva-lang-bar" role="group" aria-label="Voice Language">
                <button
                  type="button"
                  className={`segmented-btn ${language === 'te' ? 'active' : ''}`}
                  onClick={() => toggleLanguage('te')}
                >
                  తెలుగు
                </button>
                <button
                  type="button"
                  className={`segmented-btn ${language === 'en' ? 'active' : ''}`}
                  onClick={() => toggleLanguage('en')}
                >
                  English
                </button>
              </div>
            </div>

            <button
              type="button"
              className="gva-close-btn"
              aria-label="Close voice assistant"
              onClick={() => {
                stopActiveRecognizer();
                stopSpeaking();
                setIsOpen(false);
              }}
            >
              <X size={16} />
            </button>
          </div>

          {lastFocusedField && (
            <div className="gva-focus-chip" data-testid="voice-focused-field-chip">
              <MessageSquare size={12} />
              <span>Focused: {lastFocusedField.label}</span>
            </div>
          )}

          {(previewText || assistantReply || isListening) && (
            <div className="gva-transcript-box" data-testid="voice-recognized-preview">
              {(isListening || previewText) && (
                <div className="gva-heard-row">
                  <span className="gva-mini-label">{t.voice.recognizedPreviewLabel || 'Recognized Text'}</span>
                  <p className="gva-heard-text" data-testid="voice-heard-transcript">
                    {previewText ? `“${previewText}”` : t.voice.interimWaiting}
                  </p>
                </div>
              )}

              {assistantReply && (
                <div className="gva-reply-row">
                  <p className="gva-reply-text" data-testid="voice-assistant-reply" role="status" aria-live="polite">
                    {assistantReply}
                  </p>
                  {assistantState === 'speaking' && (
                    <button
                      type="button"
                      className="gva-stop-speak-btn"
                      onClick={() => {
                        stopSpeaking();
                        setAssistantState('idle');
                      }}
                    >
                      <Square size={11} />
                      <span>Stop</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {errorMessage && (
            <p className="error-text gva-error" role="alert" data-testid="voice-error-text">
              {errorMessage}
            </p>
          )}

          {pendingConfirmation && (
            <div className="gva-confirm-card" data-testid="voice-confirmation-card">
              <p className="gva-confirm-summary">{pendingConfirmation.summary}</p>
              <div className="gva-confirm-actions">
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  data-testid="voice-confirm-cancel"
                  onClick={() => {
                    setPendingConfirmation(null);
                    setAssistantReply('Cancelled. Let me know if you want to edit any details.');
                  }}
                >
                  {t.voice.cancel}
                </button>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  data-testid="voice-confirm-submit"
                  disabled={confirmBusy}
                  onClick={handleConfirmOperation}
                >
                  <Check size={14} />
                  <span>{confirmBusy ? 'Submitting…' : t.voice.confirm}</span>
                </button>
              </div>
            </div>
          )}

          <div className="gva-controls">
            <button
              type="button"
              className={`btn btn-sm ${isListening ? 'btn-danger' : 'btn-teal'}`}
              data-testid="voice-mic-toggle"
              aria-pressed={isListening}
              onClick={handleToggleMic}
            >
              {isListening ? <MicOff size={15} /> : <Mic size={15} />}
              <span>{isListening ? t.voice.stopRecording : t.voice.startRecording}</span>
            </button>

            <form className="gva-text-form" onSubmit={handleTextSubmit}>
              <label htmlFor="global-voice-input" className="sr-only">
                Speak or type naturally in Telugu or English
              </label>
              <input
                id="global-voice-input"
                data-testid="voice-text-input"
                type="text"
                className="input gva-text-input"
                value={fallbackInput}
                onChange={(e) => setFallbackInput(e.target.value)}
                placeholder={
                  language === 'te'
                    ? 'సహజంగా చెప్పండి లేదా టైప్ చేయండి...'
                    : 'Ask naturally in English, Telugu, or Tenglish...'
                }
              />
              <button
                type="submit"
                className="btn btn-ink btn-sm"
                data-testid="voice-text-submit"
                aria-label="Send voice command"
              >
                <Send size={14} />
              </button>
            </form>
          </div>
        </section>
      )}

      <button
        type="button"
        className={`gva-fab gva-fab--${assistantState}`}
        data-testid="global-voice-fab"
        aria-label={isListening ? 'Stop voice assistant' : 'Open AI voice assistant'}
        aria-expanded={isOpen}
        onClick={handleFabClick}
      >
        {assistantState === 'listening' ? (
          <MicOff size={24} />
        ) : assistantState === 'processing' || assistantState === 'executing' ? (
          <Loader2 size={24} className="gva-spin" />
        ) : assistantState === 'speaking' ? (
          <Volume2 size={24} />
        ) : (
          <Mic size={24} />
        )}
      </button>
    </div>
  );
}
