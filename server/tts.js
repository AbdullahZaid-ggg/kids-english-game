import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);
const ttsCache = new Map();
const MAX_CACHE_ITEMS = 200;

function sanitizeText(raw) {
  return String(raw || '')
    .replace(/[^\w\s.,!?'"-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 200);
}

export async function synthesizeEnglishWav(rawText, slow = false) {
  const text = sanitizeText(rawText);
  if (!text) {
    throw new Error('EMPTY_TEXT');
  }

  const cacheKey = `${slow ? '1' : '0'}:${text.toLowerCase()}`;
  if (ttsCache.has(cacheKey)) {
    return ttsCache.get(cacheKey);
  }

  if (process.platform !== 'win32') {
    throw new Error('TTS_UNSUPPORTED_PLATFORM');
  }

  const rate = slow ? -3 : 0;
  const escaped = text.replace(/'/g, "''");
  const psScript = `
Add-Type -AssemblyName System.Speech
$synth = New-Object System.Speech.Synthesis.SpeechSynthesizer
$enVoice = $synth.GetInstalledVoices() | Where-Object { $_.VoiceInfo.Culture.Name -like 'en-*' } | Select-Object -First 1
if ($enVoice) { $synth.SelectVoice($enVoice.VoiceInfo.Name) }
$synth.Rate = ${rate}
$ms = New-Object System.IO.MemoryStream
$synth.SetOutputToWaveStream($ms)
$synth.Speak('${escaped}')
$synth.Dispose()
[Convert]::ToBase64String($ms.ToArray())
`.trim();

  const { stdout } = await execFileAsync(
    'powershell.exe',
    ['-NoProfile', '-NonInteractive', '-Command', psScript],
    { timeout: 10000, maxBuffer: 5 * 1024 * 1024 }
  );

  const b64 = stdout.trim();
  if (!b64) {
    throw new Error('TTS_EMPTY_AUDIO');
  }

  const wavBuffer = Buffer.from(b64, 'base64');
  if (ttsCache.size >= MAX_CACHE_ITEMS) {
    const firstKey = ttsCache.keys().next().value;
    ttsCache.delete(firstKey);
  }
  ttsCache.set(cacheKey, wavBuffer);
  return wavBuffer;
}
