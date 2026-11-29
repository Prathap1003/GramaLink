import { Mic, MicOff, Send, Volume2, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useApp } from '../context/AppContext';
import {
  createSpeechRecognizer,
  getNavigationFeedbackMessage,
  getSpeechErrorMessage,
  getUnrecognizedFeedbackMessage,
  isSpeechRecognitionSupported,
  parseVoiceCommand,
  speakText,
} from '../services/voiceService';
import Modal from './Modal';
import './VoiceAssistantBar.css';

export default function VoiceAssistantBar({ examples = [], onTranscribe }) {
  const {
    activePage,
    language,
    toggleLanguage,
    t,
    executeVoiceIntent,
    voiceFeedback,
    setVoiceFeedback,
  } = useApp();
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [interimTranscript, setInterimTranscript] = useState('');
  const [fallbackInput, setFallbackInput] = useState('');
  const [speechError, setSpeechError] = useState('');
  const [pendingIntent, setPendingIntent] = useState(null);
  const [busy, setBusy] = useState(false);

  const recognizerRef = useRef(null);
  const sessionActiveRef = useRef(false);
  const sessionIdRef = useRef(0);
  const manualStopRef = useRef(false);
  const lastSpeechResultRef = useRef({ text: '', sessionId: 0, at: 0 });

  useEffect(() => {
    return () => {
      sessionActiveRef.current = false;
      manualStopRef.current = true;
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

  const supported = isSpeechRecognitionSupported();
  const visibleTranscript = transcript || voiceFeedback?.transcript || '';
  const visibleError = speechError || voiceFeedback?.error || '';

  const handleCommandText = (rawText, { fromSpeech = false, sessionId = null } = {}) => {
    const clean = String(rawText || '').trim();
    if (!clean) return;

    if (fromSpeech) {
      const now = Date.now();
      const prev = lastSpeechResultRef.current;
      if (
        prev.text === clean &&
        (prev.sessionId === sessionId || now - prev.at < 1500)
      ) {
        return;
      }
      lastSpeechResultRef.current = { text: clean, sessionId: sessionId || 0, at: now };
    }

    setSpeechError('');
    setInterimTranscript('');
    setTranscript(clean);
    if (onTranscribe) onTranscribe(clean);

    const intent = parseVoiceCommand(clean, { activePage, language });
    if (intent.type === 'CLARIFY') {
      const msg = getUnrecognizedFeedbackMessage(language);
      setSpeechError(msg);
      if (setVoiceFeedback) {
        setVoiceFeedback({ transcript: clean, message: '', error: msg });
      }
      speakText(msg, language === 'te' ? 'te-IN' : 'en-IN');
      return;
    }

    if (intent.type === 'NAVIGATE' || intent.type === 'NAVIGATE_BACK') {
      const feedbackMsg = getNavigationFeedbackMessage(intent, language);
      setPendingIntent(null);
      if (setVoiceFeedback) {
        setVoiceFeedback({ transcript: clean, message: feedbackMsg, error: '' });
      }
      speakText(feedbackMsg, language === 'te' ? 'te-IN' : 'en-IN');
      executeVoiceIntent({ ...intent, rawText: clean });
      return;
    }

    if (setVoiceFeedback) {
      setVoiceFeedback({ transcript: clean, message: '', error: '' });
    }
    setPendingIntent({ ...intent, rawText: clean });
    speakText(
      language === 'te' ? `మీరు ${clean} అని చెప్పారు` : intent.summary,
      language === 'te' ? 'te-IN' : 'en-IN'
    );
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
    setIsListening(false);
  };

  const toggleListening = () => {
    setSpeechError('');
    if (setVoiceFeedback) {
      setVoiceFeedback((prev) => ({ ...prev, error: '' }));
    }

    if (isListening || sessionActiveRef.current) {
      stopActiveRecognizer();
      return;
    }

    if (!isSpeechRecognitionSupported()) {
      setSpeechError(t.voice.unsupported);
      if (setVoiceFeedback) {
        setVoiceFeedback((prev) => ({ ...prev, error: t.voice.unsupported }));
      }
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
        if (onTranscribe) onTranscribe(partialText);
      },
      onResult: (text) => {
        if (currentSessionId !== sessionIdRef.current || !sessionActiveRef.current) return;
        sessionActiveRef.current = false;
        setIsListening(false);
        setInterimTranscript('');
        setFallbackInput(text);
        handleCommandText(text, { fromSpeech: true, sessionId: currentSessionId });
      },
      onError: (err) => {
        if (currentSessionId !== sessionIdRef.current) return;
        sessionActiveRef.current = false;
        setIsListening(false);
        setInterimTranscript('');
        if (manualStopRef.current && err === 'aborted') return;
        const msg = getSpeechErrorMessage(err, language);
        if (msg) {
          setSpeechError(msg);
          if (setVoiceFeedback) {
            setVoiceFeedback((prev) => ({ ...prev, error: msg }));
          }
        }
      },
      onEnd: () => {
        if (currentSessionId !== sessionIdRef.current) return;
        sessionActiveRef.current = false;
        setIsListening(false);
        setInterimTranscript('');
      },
    });

    if (recognizer) {
      recognizerRef.current = recognizer;
      setIsListening(true);
      try {
        recognizer.start();
      } catch {
        sessionActiveRef.current = false;
        setIsListening(false);
        const msg = getSpeechErrorMessage('speech_error', language);
        setSpeechError(msg);
        if (setVoiceFeedback) {
          setVoiceFeedback((prev) => ({ ...prev, error: msg }));
        }
      }
    } else {
      sessionActiveRef.current = false;
      setSpeechError(t.voice.unsupported);
    }
  };

  const handleFallbackSubmit = (e) => {
    e.preventDefault();
    if (!fallbackInput.trim()) return;
    handleCommandText(fallbackInput, { fromSpeech: false });
  };

  const confirmIntent = async () => {
    if (!pendingIntent) return;
    setBusy(true);
    try {
      await executeVoiceIntent(pendingIntent);
      setPendingIntent(null);
    } catch (err) {
      setSpeechError(err.message || 'Could not complete voice command.');
    } finally {
      setBusy(false);
    }
  };

  const defaultExamples =
    examples.length > 0
      ? examples
      : language === 'te'
        ? [
            'మార్కెట్ ఓపెన్ చేయండి',
            'Transport page ki vellu',
            'Shopping assistance ki vellali',
            'బియ్యం కావాలి',
          ]
        : [
            'Open Marketplace',
            'Go to Transport page',
            'Shopping assistance ki vellali',
            'Show drivers travelling to Tenali',
          ];

  const clearPreview = () => {
    setTranscript('');
    setInterimTranscript('');
    setSpeechError('');
    if (setVoiceFeedback) {
      setVoiceFeedback({ transcript: '', message: '', error: '' });
    }
  };

  const previewText = isListening ? interimTranscript : visibleTranscript;
  const showPreviewArea = Boolean(isListening || previewText || voiceFeedback?.message);

  return (
    <section
      className={`voice-bar ${isListening ? 'voice-bar--listening' : ''}`}
      aria-label="Voice Command Bar"
    >
      <div className="voice-bar__top">
        <div className="voice-bar__heading">
          <Volume2 size={18} color="var(--accent-teal)" />
          <h2 className="voice-bar__title">{t.voice.title}</h2>
          {isListening && (
            <span
              className="voice-bar__listening-indicator"
              data-testid="voice-listening-indicator"
              role="status"
              aria-live="polite"
            >
              <span className="voice-bar__pulse-dot" aria-hidden="true" />
              <span>{t.voice.listeningBadge || 'Listening…'}</span>
            </span>
          )}
        </div>

        <div className="segmented-bar" role="group" aria-label="Voice & Display Language">
          <button
            type="button"
            className={`segmented-btn ${language === 'te' ? 'active' : ''}`}
            onClick={() => toggleLanguage('te')}
          >
            తెలుగు (te-IN)
          </button>
          <button
            type="button"
            className={`segmented-btn ${language === 'en' ? 'active' : ''}`}
            onClick={() => toggleLanguage('en')}
          >
            English (en-IN)
          </button>
        </div>
      </div>

      <div className="voice-bar__controls">
        <button
          type="button"
          className={`btn ${isListening ? 'btn-danger' : 'btn-teal'}`}
          aria-pressed={isListening}
          onClick={toggleListening}
        >
          {isListening ? <MicOff size={18} /> : <Mic size={18} />}
          <span>{isListening ? t.voice.stopRecording : t.voice.startRecording}</span>
        </button>

        <form className="voice-bar__form" onSubmit={handleFallbackSubmit}>
          <label htmlFor="global-voice-input" className="sr-only">
            {t.voice.placeholder}
          </label>
          <input
            id="global-voice-input"
            type="search"
            className="input"
            value={fallbackInput}
            onChange={(e) => setFallbackInput(e.target.value)}
            placeholder={t.voice.placeholder}
          />
          <button type="submit" className="btn btn-ink">
            <Send size={16} />
            <span>{t.voice.runCommand}</span>
          </button>
        </form>
      </div>

      {isListening && (
        <div className="voice-bar__status" role="status" aria-live="polite">
          <span className="voice-bar__pulse-dot" aria-hidden="true" />
          <span>{t.voice.recordingStatus}</span>
        </div>
      )}

      {!supported && !visibleError && (
        <p className="voice-bar__hint">{t.voice.unsupported}</p>
      )}

      {visibleError && (
        <p className="error-text" role="alert" style={{ marginTop: '8px' }}>
          {visibleError}
        </p>
      )}

      {showPreviewArea && (
        <div
          className={`voice-bar__preview ${isListening ? 'is-live' : ''}`}
          data-testid="voice-recognized-preview"
          role="region"
          aria-label={t.voice.recognizedPreviewLabel || 'Recognized Text'}
        >
          <div className="voice-bar__preview-header">
            <span className="voice-bar__preview-label">
              {t.voice.recognizedPreviewLabel || 'Recognized Text'}
            </span>
            {!isListening && previewText && (
              <button
                type="button"
                className="voice-bar__preview-clear"
                onClick={clearPreview}
                aria-label={t.voice.clearPreview || 'Clear'}
              >
                <X size={14} />
                <span>{t.voice.clearPreview || 'Clear'}</span>
              </button>
            )}
          </div>
          <p
            className={`voice-bar__preview-text ${!previewText ? 'is-waiting' : ''}`}
            data-testid="voice-heard-transcript"
          >
            {previewText ? `“${previewText}”` : t.voice.interimWaiting || 'Waiting for your voice command…'}
          </p>
          {!visibleError && !isListening && voiceFeedback?.message && (
            <p className="voice-bar__feedback" role="status" aria-live="polite">
              {voiceFeedback.message}
            </p>
          )}
        </div>
      )}

      <div className="voice-bar__examples">
        <span className="voice-bar__examples-label">{t.voice.examplesTitle}</span>
        {defaultExamples.map((ex) => (
          <button
            key={ex}
            type="button"
            className="voice-shortcut-btn"
            onClick={() => {
              setFallbackInput(ex);
              handleCommandText(ex, { fromSpeech: false });
            }}
          >
            {ex}
          </button>
        ))}
      </div>

      <Modal
        open={Boolean(pendingIntent)}
        title={t.voice.confirmAction}
        onClose={() => setPendingIntent(null)}
      >
        {pendingIntent && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.92rem' }}>
              <strong>{t.voice.recognizedLabel}:</strong> “{pendingIntent.rawText}”
            </p>
            <div
              style={{
                padding: '12px 14px',
                borderRadius: 'var(--radius-md)',
                backgroundColor: 'var(--accent-teal-soft)',
                border: '1px solid #99D5C9',
                fontWeight: 600,
                color: 'var(--bg-ink)',
              }}
            >
              {pendingIntent.summary}
            </div>
            <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setPendingIntent(null)}
              >
                {t.voice.cancel}
              </button>
              <button
                type="button"
                className="btn btn-primary"
                disabled={busy}
                onClick={confirmIntent}
              >
                {t.voice.confirm}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </section>
  );
}
