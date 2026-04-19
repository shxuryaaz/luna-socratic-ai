/**
 * Aura 2 models + upbeat copy. `speed` > 1.0 reads brighter/more energetic via Deepgram.
 * @see https://developers.deepgram.com/docs/tts-models
 */
const AGENT_AUDIO: Record<
  string,
  { voice: string; greeting: string }
> = {
  Nova: {
    voice: 'aura-2-athena-en',
    greeting:
      "Hey judges! I'm Nova — I get to plan the mission and keep our crew smiling and on track!",
  },
  Speck: {
    voice: 'aura-2-zeus-en',
    greeting:
      "Hey there! I'm Speck — I love hunting down exactly where the code breaks and cheering when we fix it!",
  },
  Patch: {
    voice: 'aura-2-orion-en',
    greeting: "Hi judges! I'm Patch — I write the fix fast and I'm pumped when it lands!",
  },
  Crackle: {
    voice: 'aura-2-arcas-en',
    greeting:
      "Hey judges! I'm Crackle — I keep things sharp and celebrate when only the good fixes ship!",
  },
  Ping: {
    voice: 'aura-2-luna-en',
    greeting:
      "Hi everyone! I'm Ping — I run the tests with a grin and love calling mission complete!",
  },
};

const WAKE_GREETINGS: Record<string, string> = {
  nova: 'Nova: planning and sequencing.',
  speck: 'Speck: locating faults in the code.',
  patch: 'Patch: applying fixes.',
  crackle: 'Crackle: reviewing changes.',
  ping: 'Ping: running checks.',
};

function getDeepgramKey(): string | undefined {
  const k = import.meta.env.VITE_DEEPGRAM_API_KEY as string | undefined;
  return k?.trim() || undefined;
}

let lastAudio: HTMLAudioElement | null = null;

const TTS_SPEED = 1.12;

export async function speakWithDeepgram(text: string, voiceModel: string): Promise<void> {
  const apiKey = getDeepgramKey();
  if (!apiKey) {
    console.warn('VITE_DEEPGRAM_API_KEY is not set; skipping TTS playback.');
    return;
  }

  const params = new URLSearchParams({
    model: voiceModel,
    speed: String(TTS_SPEED),
  });
  const url = `https://api.deepgram.com/v1/speak?${params.toString()}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Token ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ text }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    console.error('Deepgram speak failed:', res.status, errText);
    return;
  }

  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);
  if (lastAudio) {
    lastAudio.pause();
    lastAudio.src = '';
  }
  const audio = new Audio(objectUrl);
  audio.playbackRate = 1.04;
  lastAudio = audio;
  audio.addEventListener('ended', () => URL.revokeObjectURL(objectUrl));
  try {
    await audio.play();
  } catch (e) {
    console.warn('Audio play failed:', e);
    URL.revokeObjectURL(objectUrl);
  }
}

/** Public: play agent greeting over Deepgram and notify UI. */
export async function greetAgent(agentName: string): Promise<void> {
  const key = agentName.trim();
  const cfg = AGENT_AUDIO[key];
  if (!cfg) return;

  window.dispatchEvent(
    new CustomEvent('luna:greeting', {
      detail: { agent: key, text: cfg.greeting },
    })
  );

  await speakWithDeepgram(cfg.greeting, cfg.voice);
}

class VoiceGreetingSystem {
  private recognition: any = null;

  constructor() {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (SpeechRecognition) {
      this.recognition = new SpeechRecognition();
      this.recognition.continuous = true;
      this.recognition.interimResults = false;
      this.recognition.lang = 'en-US';

      this.recognition.onresult = (event: any) => {
        const transcript = event.results[event.results.length - 1][0].transcript.toLowerCase();

        for (const [name, greeting] of Object.entries(WAKE_GREETINGS)) {
          if (transcript.includes(`hey ${name}`) || transcript.includes(`hi ${name}`)) {
            void this.greetWake(name, greeting);
            break;
          }
        }
      };
    }
  }

  start() {
    if (this.recognition) {
      try {
        this.recognition.start();
      } catch (e) {
        console.warn('Speech recognition already started or failed:', e);
      }
    }
  }

  stop() {
    if (this.recognition) {
      this.recognition.stop();
    }
  }

  private async greetWake(name: string, shortText: string) {
    const pretty = name.charAt(0).toUpperCase() + name.slice(1);
    window.dispatchEvent(
      new CustomEvent('luna:greeting', {
        detail: { agent: pretty, text: shortText },
      })
    );

    const cfg = AGENT_AUDIO[pretty];
    if (cfg) {
      await speakWithDeepgram(cfg.greeting, cfg.voice);
    } else {
      await speakWithDeepgram(shortText, 'aura-2-athena-en');
    }
  }
}

export const voiceSystem = new VoiceGreetingSystem();
