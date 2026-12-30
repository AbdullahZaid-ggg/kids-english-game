let activeAudio: HTMLAudioElement | null = null;

export function isSpeechSupported(): boolean {
  return typeof window !== 'undefined';
}

function playServerTTS(text: string, slow: boolean): void {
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

    if (preferred) {
      try {
        window.speechSynthesis.cancel();
        window.speechSynthesis.resume();
        const utterance = new SpeechSynthesisUtterance(clean);
        utterance.lang = 'en-US';
        utterance.rate = rate;
        utterance.pitch = 1.05;
        utterance.voice = preferred;

        let started = false;
        utterance.onstart = () => {
          started = true;
        };
        utterance.onerror = () => {
          if (!started) playServerTTS(clean, slow);
        };

        window.speechSynthesis.speak(utterance);

        window.setTimeout(() => {
          if (!started && !window.speechSynthesis.speaking) {
            playServerTTS(clean, slow);
          }
        }, 400);

        return true;
      } catch {
        playServerTTS(clean, slow);
        return true;
      }
    }
  }

  // Fallback when Web Speech API has no voices (e.g. embedded webviews)
  playServerTTS(clean, slow);
  return true;
}
