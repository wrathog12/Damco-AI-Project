"""
STT wrapper — Sarvam Saaras for speech-to-text.

Language is auto-detected ("unknown"), so one call covers Hindi, English,
Bengali, Marathi, Hinglish and the other Indian languages Sarvam supports, and
the detected language comes back with the transcript.

**Benchmark only.** The live pipeline uses Pipecat's streaming
`SarvamSTTService` (see `voice/pipeline.py`); this batch-upload path is kept
because `test.py` is the repo's only per-stage timing tool. Do not wire it back
into the voice loop — uploading a whole WAV after the caller stops talking is
exactly the latency P2 removed.
"""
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


def transcribe(audio_data: np.ndarray, sample_rate: int = 48000) -> tuple[str, str]:
    """
    Transcribe audio data using Sarvam's REST API (clips under 30 seconds).

    Args:
        audio_data: numpy array of audio samples (int16 or float32)
        sample_rate: sample rate in Hz (default 48000, standard for WebRTC)

    Returns:
        (transcript_text, detected_language) — language as a short code, e.g. "hi"
    """
    if audio_data.ndim == 2:
        audio_data = audio_data.flatten()
    if audio_data.size == 0:
        return "", settings.stt_language

    if audio_data.dtype == np.float32:
        audio_data = (audio_data * 32767).astype(np.int16)
    elif audio_data.dtype != np.int16:
        audio_data = audio_data.astype(np.int16)

    buf = io.BytesIO()
    with wave.open(buf, "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sample_rate)
        wf.writeframes(audio_data.tobytes())

    response = _get_client().speech_to_text.transcribe(
        file=("audio.wav", buf.getvalue(), "audio/wav"),
        model=settings.stt_model,
        language_code="unknown",
    )
    # "hi-IN" → "hi"; None when Sarvam could not tell.
    code = (response.language_code or settings.stt_language).split("-")[0].lower()
    return response.transcript.strip(), code
