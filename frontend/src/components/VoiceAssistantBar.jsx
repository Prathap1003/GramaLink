import { Mic, MicOff, Send, Volume2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useApp } from '../context/AppContext';
import {
  createSpeechRecognizer,
  getSpeechErrorMessage,
  isSpeechRecognitionSupported,
  parseVoiceCommand,
  speakText,
} from '../services/voiceService';
import Modal from './Modal';
import './VoiceAssistantBar.css';

export default function VoiceAssistantBar({ examples = [], onTranscribe }) {
  const { activePage, language, toggleLanguage, t, executeVoiceIntent } = useApp();
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [fallbackInput, setFallbackInput] = useState('');
  const [speechError, setSpeechError] = useState('');
  const [pendingIntent, setPendingIntent] = useState(null);
  const [busy, setBusy] = useState(false);
  const recognizerRef = useRef(null);

  useEffect(() => {
    return () => {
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

  const handleCommandText = (rawText) => {
    const clean = String(rawText || '').trim();
    if (!clean) return;
    setSpeechError('');
    setTranscript(clean);
    if (onTranscribe) onTranscribe(clean);

    const intent = parseVoiceCommand(clean, { activePage, language });
    if (intent.type === 'CLARIFY') {
      const msg =
        language === 'te'
          ? 'దయచేసి వస్తువు, షాపింగ్ జాబితా, పార్సెల్ లేదా రూట్ పేరును స్పష్టంగా చెప్పండి.'
          : 'Please specify a product, shopping list, parcel, or travel route.';
      setSpeechError(msg);
      speakText(msg, language === 'te' ? 'te-IN' : 'en-IN');
      return;
    }

    setPendingIntent({ ...intent, rawText: clean });
    speakText(
      language === 'te' ? `మీరు ${clean} అని చెప్పారు` : intent.summary,
      language === 'te' ? 'te-IN' : 'en-IN'
    );
  };

  const toggleListening = () => {
    setSpeechError('');
    if (isListening && recognizerRef.current) {
      recognizerRef.current.stop();
      setIsListening(false);
      return;
    }

    if (!isSpeechRecognitionSupported()) {
      setSpeechError(t.voice.unsupported);
      return;
    }

    const recognizer = createSpeechRecognizer({
      lang: language === 'te' ? 'te-IN' : 'en-IN',
      interimResults: true,
      onInterim: (partialText) => {
        setFallbackInput(partialText);
        if (onTranscribe) onTranscribe(partialText);
      },
      onResult: (text) => {
        setIsListening(false);
        setFallbackInput(text);
        handleCommandText(text);
      },
      onError: (err) => {
        setIsListening(false);
        setSpeechError(getSpeechErrorMessage(err, language));
      },
      onEnd: () => {
        setIsListening(false);
      },
    });

    if (recognizer) {
      recognizerRef.current = recognizer;
      setIsListening(true);
      try {
        recognizer.start();
      } catch {
        setIsListening(false);
        setSpeechError(getSpeechErrorMessage('speech_error', language));
      }
    }
  };

  const handleFallbackSubmit = (e) => {
    e.preventDefault();
    if (!fallbackInput.trim()) return;
    handleCommandText(fallbackInput);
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
            'బియ్యం కావాలి',
            'పార్సెల్ పంపాలి',
            'షాపింగ్ సహాయం',
            'Mangalagiri to Tenali',
          ]
        : [
            'Open marketplace',
            'I want to send a parcel',
            'I need someone to buy these items',
            'Show drivers travelling to Tenali',
          ];

  return (
    <section className="voice-bar" aria-label="Voice Command Bar">
      <div className="voice-bar__top">
        <div className="voice-bar__heading">
          <Volume2 size={18} color="var(--accent-teal)" />
          <h2 className="voice-bar__title">{t.voice.title}</h2>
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
        <p className="voice-bar__status" role="status" aria-live="polite">
          {t.voice.recordingStatus}
        </p>
      )}

      {!supported && !speechError && (
        <p className="voice-bar__hint">{t.voice.unsupported}</p>
      )}

      {speechError && (
        <p className="error-text" style={{ marginTop: '8px' }}>
          {speechError}
        </p>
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
              handleCommandText(ex);
            }}
          >
            {ex}
          </button>
        ))}
        {transcript && (
          <span className="voice-bar__heard">
            {t.voice.recognizedLabel}: “{transcript}”
          </span>
        )}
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
