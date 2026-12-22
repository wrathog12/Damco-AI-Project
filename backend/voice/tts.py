"""
TTS wrapper — Sarvam Bulbul for text-to-speech.
Returns audio as numpy array (PCM int16).

**Benchmark and test-speech only**, like `voice/stt.py`. The live pipeline uses
Pipecat's streaming `SarvamTTSService` (see `voice/pipeline.py`); this batch REST
path exists so `test.py` can time the stage on its own, and so the live test
scripts (`two_callers.py`, `barge_in.py`, `verify_quota.py`) can synthesise the
utterances they play into a call.
"""
import base64
import io
import wave

import numpy as np
from sarvamai import SarvamAI

from config import settings

_client: SarvamAI | None = None


def _get_client() -> SarvamAI:
    global _client
    if _client is None:
        _client = SarvamAI(api_subscription_key=settings.sarvam_api_key)
    return _client


def _wav_to_pcm(wav_bytes: bytes) -> np.ndarray:
    with wave.open(io.BytesIO(wav_bytes), "rb") as wf:
        return np.frombuffer(wf.readframes(wf.getnframes()), dtype=np.int16)


def synthesize(text: str, sample_rate: int = 24000,
               language: str = "hi-IN") -> np.ndarray:
    """
    Convert text to speech using Sarvam Bulbul.

    Args:
        text: text to synthesize
        sample_rate: output sample rate (8000, 16000, 22050 or 24000)
        language: Sarvam language code, e.g. "hi-IN", "en-IN", "bn-IN"

    Returns:
        numpy array of audio samples (int16, mono)
    """
    if not text.strip():
        return np.array([], dtype=np.int16)

    response = _get_client().text_to_speech.convert(
        text=text,
        target_language_code=language,
        speaker=settings.tts_voice_id,
        model=settings.tts_model,
        speech_sample_rate=sample_rate,
    )
    # Long text comes back as several WAV chunks, each base64-encoded.
    chunks = [_wav_to_pcm(base64.b64decode(a)) for a in response.audios]
    return np.concatenate(chunks) if chunks else np.array([], dtype=np.int16)
