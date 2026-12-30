let activeAudio: HTMLAudioElement | null = null;

export function isSpeechSupported(): boolean {
  return typeof window !== 'undefined';
}

function isLocalServer(): boolean {
  if (typeof window === 'undefined') return false;
  const h = window.location.hostname;
  return h === 'localhost' || h === '127.0.0.1';
}

function playServerTTS(text: string, slow: boolean): void {
  if (!isLocalServer()) return;
  try {
    if (activeAudio) {
      activeAudio.pause();
      activeAudio = null;
    }
    const url = `/api/tts?text=${encodeURIComponent(text)}&slow=${slow ? '1' : '0'}`;
    const audio = new Audio(url);
    activeAudio = audio;
    audio.play().catch(() => {
      // Ignore autoplay blocks if triggered without user gesture
    });
  } catch {
    // Ignore audio errors
  }
}

export function speakEnglish(text: string, rate = 0.88): boolean {
  const clean = text.trim();
  if (!clean || typeof window === 'undefined') {
    return false;
  }

  const slow = rate < 0.75;

  if ('speechSynthesis' in window) {
    const voices = window.speechSynthesis.getVoices();
    const preferred =
      voices.find((v) => v.lang.startsWith('en-US')) ||
      voices.find((v) => v.lang.startsWith('en'));

    if (preferred || !isLocalServer()) {
      try {
        window.speechSynthesis.cancel();
        window.speechSynthesis.resume();
        const utterance = new SpeechSynthesisUtterance(clean);
        utterance.lang = 'en-US';
        utterance.rate = rate;
        utterance.pitch = 1.05;
        if (preferred) utterance.voice = preferred;

        let started = false;
        utterance.onstart = () => {
          started = true;
        };
        utterance.onerror = () => {
          if (!started) playServerTTS(clean, slow);
        };

        window.speechSynthesis.speak(utterance);

        if (isLocalServer()) {
          window.setTimeout(() => {
            if (!started && !window.speechSynthesis.speaking) {
              playServerTTS(clean, slow);
            }
          }, 400);
        }

        return true;
      } catch {
        playServerTTS(clean, slow);
        return true;
      }
    }
  }

  playServerTTS(clean, slow);
  return true;
}
