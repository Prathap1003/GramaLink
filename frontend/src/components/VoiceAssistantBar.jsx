import { Mic, MicOff, Send, Volume2 } from 'lucide-react';
import { useRef, useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import {
  createSpeechRecognizer,
  isSpeechRecognitionSupported,
  parseVoiceCommand,
  speakText,
} from '../services/voiceService';
import Modal from './Modal';
import './VoiceAssistantBar.css';

export default function VoiceAssistantBar({ examples = [] }) {
  const { language, toggleLanguage, t, executeVoiceIntent, searchLoading, searchError, searchResults } = useApp();
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [fallbackInput, setFallbackInput] = useState('');
  const [speechError, setSpeechError] = useState('');
  const [pendingIntent, setPendingIntent] = useState(null);
  const [voiceSearchLoading, setVoiceSearchLoading] = useState(false);
  const recognizerRef = useRef(null);

  // Speak back voice search results when they arrive
  useEffect(() => {
    if (!voiceSearchLoading && searchLoading === false && searchResults.length > 0 && !searchError) {
      const count = searchResults.length;
      const firstProduct = searchResults[0]?.product_name || searchResults[0]?.name || 'products';
      const msg =
        language === 'te'
          ? `ప్రోডక్ట్ "${firstProduct}" కోసం ${count} ఉత్పత్తులు దొరికాయి`
          : `Found ${count} products for "${firstProduct}"`;
      speakText(msg, language === 'te' ? 'te-IN' : 'en-IN');
    }
  }, [searchLoading, searchResults, searchError, voiceSearchLoading, language]);

  const supported = isSpeechRecognitionSupported();

  const handleCommandText = (rawText) => {
    const clean = rawText.trim();
    if (!clean) return;
    setTranscript(clean);
    const intent = parseVoiceCommand(clean);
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

    if (!supported) {
      setSpeechError(t.voice.unsupported);
      return;
    }

    const recognizer = createSpeechRecognizer({
      lang: language === 'te' ? 'te-IN' : 'en-IN',
      onResult: (text) => {
        setFallbackInput(text);
        handleCommandText(text);
      },
      onError: (err) => {
        setIsListening(false);
        setSpeechError(
          err === 'not-allowed'
            ? 'Microphone permission was denied. You can type your command below.'
            : 'Could not hear clearly. Please try again or type below.'
        );
      },
      onEnd: () => {
        setIsListening(false);
      },
    });

    if (recognizer) {
      recognizerRef.current = recognizer;
      setIsListening(true);
      recognizer.start();
    }
  };

  const handleFallbackSubmit = (e) => {
    e.preventDefault();
    if (!fallbackInput.trim()) return;
    handleCommandText(fallbackInput);
  };

  const confirmIntent = async () => {
    if (pendingIntent) {
      // If the intent is unclear (empty query for search), ask user to repeat
      if (
        pendingIntent.type === 'SEARCH_PRODUCTS' &&
        !pendingIntent.payload?.query
      ) {
        setSpeechError(
          language === 'te'
            ? 'మీరు ఏ పదార్థం కోసం చూస్తున్నారో చెప్పండి'
            : 'Please specify what product you want to search for.'
        );
        setPendingIntent(null);
        return;
      }
      setVoiceSearchLoading(true);
      try {
        await executeVoiceIntent(pendingIntent);
      } catch (err) {
        setSpeechError(err.message || 'Voice search failed. Please try again.');
      } finally {
        setVoiceSearchLoading(false);
        setPendingIntent(null);
      }
    }
  };

  const defaultExamples =
    examples.length > 0
      ? examples
      : [
          'నాకు టమాటాలు కావాలి',
          'Find nearby vegetable sellers',
          'My route is Kurnool to Nandyal',
          'Add tomatoes',
        ];

  return (
    <section className="voice-card" aria-label="Voice Command Interface">
      <div className="voice-header">
        <div className="voice-title-wrap">
          <Volume2 size={20} color="var(--color-agri)" />
          <h2 className="voice-title">{t.voice.title}</h2>
        </div>

        <div className="lang-switch" role="group" aria-label="Voice Language">
          <button
            type="button"
            className={`lang-btn ${language === 'te' ? 'active' : ''}`}
            onClick={() => toggleLanguage('te')}
          >
            తెలుగు (te-IN)
          </button>
          <button
            type="button"
            className={`lang-btn ${language === 'en' ? 'active' : ''}`}
            onClick={() => toggleLanguage('en')}
          >
            English (en-IN)
          </button>
        </div>
      </div>

      <div className="voice-controls-row">
        <button
          type="button"
          className={`mic-btn ${isListening ? 'listening voice-listening-ring' : ''}`}
          onClick={toggleListening}
        >
          {isListening ? <MicOff size={22} /> : <Mic size={22} />}
          <span>{isListening ? t.voice.listening : t.voice.tapToSpeak}</span>
        </button>

        <form className="voice-fallback-form" onSubmit={handleFallbackSubmit}>
          <label htmlFor="voice-text-fallback" className="sr-only">
            {t.voice.placeholder}
          </label>
          <input
            id="voice-text-fallback"
            type="text"
            className="input"
            value={fallbackInput}
            onChange={(e) => setFallbackInput(e.target.value)}
            placeholder={t.voice.placeholder}
          />
          <button type="submit" className="btn btn-primary">
            <Send size={17} />
            <span>{t.voice.runCommand}</span>
          </button>
        </form>
      </div>

      {!supported && !speechError && (
        <p style={{ margin: '10px 0 0', fontSize: '0.85rem', color: 'var(--color-brown)' }}>
          {t.voice.unsupported}
        </p>
      )}

      {speechError && (
        <p className="error-text" style={{ marginTop: '10px' }}>
          {speechError}
        </p>
      )}

      {transcript && (
        <div className="voice-transcript-box">
          <span>
            <strong>{t.voice.recognizedLabel}</strong> “{transcript}”
          </span>
        </div>
      )}

      <div className="voice-examples">
        <span style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--color-brown)' }}>
          {t.voice.examplesTitle}
        </span>
        {defaultExamples.map((ex) => (
          <button
            key={ex}
            type="button"
            className="voice-chip"
            onClick={() => {
              setFallbackInput(ex);
              handleCommandText(ex);
            }}
          >
            “{ex}”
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
            <p style={{ margin: 0, color: 'var(--color-muted)' }}>
              <strong>{t.voice.recognizedLabel}</strong> “{pendingIntent.rawText}”
            </p>
            <div
              style={{
                padding: '12px 14px',
                borderRadius: 'var(--radius-md)',
                backgroundColor: 'var(--color-mint-soft)',
                border: '1px solid var(--color-mint-border)',
                fontWeight: 600,
                color: 'var(--color-forest)',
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
              <button type="button" className="btn btn-primary" onClick={confirmIntent}>
                {t.voice.confirm}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </section>
  );
}
