#!/usr/bin/env python3
"""MV Tránsito · graba la voz de Vera (rioplatense) una sola vez.

Por qué así: la voz del navegador depende del teléfono de cada persona (suena robótica y arranca con
demora). Acá se sintetiza cada frase fija UNA vez y se distribuye como MP3: al tocar, suena al
instante y sin señal.

Motor: la voz neural uruguaya de Azure, «es-UY-ValentinaNeural». Se cambió porque la anterior
(Piper, `es_AR-daniela-high`) se notaba mucho que era IA. Piper sigue disponible sin red ni clave con
MVT_VOZ_MOTOR=piper. Cambiar de motor regraba todas las frases sintéticas en la próxima corrida.

Solo regraba lo que cambió: compara la huella del texto y la firma del motor con las del manifiesto.
Una frase grabada por una persona (`npm run voz:importar`) no se pisa con la voz sintética mientras
su texto siga igual; si el texto cambia, se avisa que hay que regrabarla y mientras tanto suena la
sintética.

Cómo se busca que suene natural y no "leído":
  - las respuestas se escriben en oraciones cortas, como se habla;
  - la app va apenas más pausada que una charla (la escucha alguien que acaba de chocar);
  - sin silencio al principio (la frase arranca apenas se toca) y volumen parejo entre todas.

Requisitos (herramientas de generación, no dependencias de la app): ffmpeg en el PATH y
  - Azure (por defecto): un recurso de Voz de Azure. AZURE_SPEECH_KEY es su clave (en un entorno
    donde la clave la agrega el proxy de red, cualquier valor sirve) y AZURE_SPEECH_REGION su región
    (eastus si no se indica). El plan gratis F0 alcanza de sobra: todo el guion son ~20.000 caracteres.
  - Piper (MVT_VOZ_MOTOR=piper): pip install piper-tts y PIPER_VOICES_DIR=<carpeta con
    es_AR-daniela-high.onnx y su .json>.

Uso:
    node scripts/exportar_guion_voz.mjs && python3 scripts/generar_voz.py [--todo]
"""
from __future__ import annotations

import hashlib
import json
import os
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.request
from pathlib import Path
from xml.sax.saxutils import escape

RAIZ = Path(__file__).resolve().parent.parent
AUDIO = Path(os.environ.get("MVT_AUDIO_DIR", RAIZ / "web" / "app" / "audio"))
VIDEO_AUDIO = Path(os.environ.get("MVT_VIDEO_AUDIO_DIR", RAIZ / "scripts" / ".video_audio"))   # narración del video: no viaja en la app

MOTOR_VOZ = os.environ.get("MVT_VOZ_MOTOR", "azure")
AZURE_REGION = os.environ.get("AZURE_SPEECH_REGION", "eastus")
AZURE_VOZ = os.environ.get("AZURE_VOZ", "es-UY-ValentinaNeural")
# Ritmo de la app con Azure (SSML prosody rate). Si cambia, se regraban todas las frases sintéticas.
RITMO = "-4%"
INTENTOS = 6   # el plan gratis admite 20 pedidos por minuto: ante un 429 se espera y se reintenta

VOZ = "es_AR-daniela-high"
VOCES = Path(os.environ.get("PIPER_VOICES_DIR", Path(tempfile.gettempdir()) / "piper_voices"))
# Ajustes de Piper. Si cambian, se regraban todas las frases sintéticas (no las de una persona).
AJUSTES = {"length_scale": "1.08", "noise_scale": "0.667", "noise_w": "0.9", "sentence_silence": "0.42"}


def firma_motor(ritmo: str = RITMO, ajustes: dict | None = None) -> str:
    """Lo que identifica cómo se grabó una frase: si cambia, la frase se vuelve a grabar."""
    if MOTOR_VOZ == "azure":
        return f"azure:{AZURE_VOZ}:rate={ritmo}"
    if MOTOR_VOZ == "piper":
        return f"piper:{VOZ}:" + ":".join(f"{k}={v}" for k, v in (ajustes or AJUSTES).items())
    raise SystemExit(f"MVT_VOZ_MOTOR={MOTOR_VOZ!r} no existe: usá azure o piper.")


MOTOR = firma_motor()
# Arranque sin silencio (se dejan 15 ms para no cortar la primera consonante), graves de más afuera,
# volumen parejo y un respiro mínimo al final para que no corte seco.
FILTRO = ("silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.015,"
          "highpass=f=70,loudnorm=I=-17:TP=-1.5:LRA=11,apad=pad_dur=0.12")


def ssml(texto: str, voz: str = AZURE_VOZ, ritmo: str = RITMO) -> str:
    idioma = "-".join(voz.split("-")[:2])
    return (f'<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="{idioma}">'
            f'<voice name="{escape(voz)}"><prosody rate="{escape(ritmo)}">{escape(texto)}</prosody></voice></speak>')


def _wav_azure(texto: str, wav: Path, ritmo: str) -> None:
    clave = os.environ.get("AZURE_SPEECH_KEY")
    if not clave:
        raise SystemExit("Falta AZURE_SPEECH_KEY, la clave del recurso de Voz de Azure "
                         "(o usá la voz sin red: MVT_VOZ_MOTOR=piper).")
    pedido = urllib.request.Request(
        f"https://{AZURE_REGION}.tts.speech.microsoft.com/cognitiveservices/v1",
        data=ssml(texto, AZURE_VOZ, ritmo).encode("utf-8"), method="POST",
        headers={"Ocp-Apim-Subscription-Key": clave, "Content-Type": "application/ssml+xml",
                 "X-Microsoft-OutputFormat": "riff-24khz-16bit-mono-pcm", "User-Agent": "mv-transito-voz"})
    for intento in range(1, INTENTOS + 1):
        try:
            with urllib.request.urlopen(pedido, timeout=60) as r:
                wav.write_bytes(r.read())
            return
        except urllib.error.HTTPError as e:
            if e.code in (401, 403):
                raise SystemExit(f"Azure rechazó la clave ({e.code}): revisá AZURE_SPEECH_KEY y que la región "
                                 f"del recurso sea {AZURE_REGION}.") from e
            if e.code not in (429, 500, 502, 503, 504) or intento == INTENTOS:
                raise SystemExit(f"Azure no pudo grabar la frase ({e.code}): {e.read()[:200]!r}") from e
            espera = float(e.headers.get("Retry-After") or 2 ** intento)
        except urllib.error.URLError as e:
            if intento == INTENTOS:
                raise SystemExit(f"No se pudo llegar a Azure: {e.reason}") from e
            espera = 2 ** intento
        time.sleep(min(espera, 60))


def _wav_piper(texto: str, wav: Path, ajustes: dict) -> None:
    modelo = VOCES / f"{VOZ}.onnx"
    if not modelo.exists():
        raise SystemExit(f"Falta la voz {modelo}. Bajala de huggingface.co/rhasspy/piper-voices "
                         f"(es/es_AR/daniela/high) y apuntá PIPER_VOICES_DIR a su carpeta.")
    subprocess.run(
        [sys.executable, "-m", "piper", "-m", str(modelo), "-f", str(wav),
         "--length-scale", ajustes["length_scale"], "--noise-scale", ajustes["noise_scale"],
         "--noise-w-scale", ajustes["noise_w"], "--sentence-silence", ajustes["sentence_silence"]],
        input=texto.encode("utf-8"), check=True, capture_output=True)


def sintetizar(texto: str, destino_mp3: Path, ritmo: str = RITMO, ajustes: dict | None = None) -> float:
    """Graba una frase con el motor elegido y la deja lista para la app (sin silencio al inicio, volumen parejo)."""
    with tempfile.TemporaryDirectory() as tmp:
        wav = Path(tmp) / "f.wav"
        if MOTOR_VOZ == "azure":
            _wav_azure(texto, wav, ritmo)
            muestreo = "24000"
        else:
            _wav_piper(texto, wav, ajustes or AJUSTES)
            muestreo = "22050"
        destino_mp3.parent.mkdir(parents=True, exist_ok=True)
        subprocess.run(
            ["ffmpeg", "-y", "-loglevel", "error", "-i", str(wav), "-af", FILTRO,
             "-ac", "1", "-ar", muestreo, "-b:a", "48k", str(destino_mp3)],
            check=True)
    return duracion(destino_mp3)


def duracion(archivo: Path) -> float:
    salida = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(archivo)],
                            check=True, capture_output=True, text=True).stdout.strip()
    return round(float(salida), 2)


def huella_archivo(archivo: Path) -> str:
    """Huella del MP3: va en la dirección del audio, así una frase regrabada nunca suena con la copia vieja."""
    return hashlib.sha256(archivo.read_bytes()).hexdigest()[:16]


def main() -> None:
    todo = "--todo" in sys.argv
    guion = json.loads((AUDIO / "guion.json").read_text(encoding="utf-8"))
    ruta_manifiesto = AUDIO / "manifest.json"
    manifiesto = json.loads(ruta_manifiesto.read_text(encoding="utf-8")) if ruta_manifiesto.exists() else {}
    ruta_video = VIDEO_AUDIO / "manifest.json"
    man_video = json.loads(ruta_video.read_text(encoding="utf-8")) if ruta_video.exists() else {}

    nuevos = 0
    for item in guion:
        es_video = item.get("soloVideo")
        carpeta, man = (VIDEO_AUDIO, man_video) if es_video else (AUDIO, manifiesto)
        mp3 = carpeta / f"{item['id']}.mp3"
        previo = man.get(item["id"]) or {}
        mismo_texto = previo.get("hash") == item["hash"] and mp3.exists()
        if previo.get("fuente") == "locucion":
            if mismo_texto:
                continue   # grabada por una persona: no se toca
            print(f"  ⚠ {item['id']}: cambió el texto y la grabación de la locución quedó vieja. "
                  f"Suena la voz sintética hasta que se regrabe.")
        elif not todo and mismo_texto and previo.get("motor") == MOTOR:
            continue
        seg = sintetizar(item["texto"], mp3)
        man[item["id"]] = {"hash": item["hash"], "seg": seg, "archivo": huella_archivo(mp3), "fuente": "sintetica", "motor": MOTOR}
        nuevos += 1
        print(f"  {item['id']}  {seg:.1f}s")

    # Lo que ya no está en el guion se borra: no queda audio huérfano diciendo algo viejo.
    vigentes = {i["id"] for i in guion if not i.get("soloVideo")}
    for clave in [k for k in manifiesto if k not in vigentes]:
        (AUDIO / f"{clave}.mp3").unlink(missing_ok=True)
        del manifiesto[clave]
    vig_video = {i["id"] for i in guion if i.get("soloVideo")}
    for clave in [k for k in man_video if k not in vig_video]:
        (VIDEO_AUDIO / f"{clave}.mp3").unlink(missing_ok=True)
        del man_video[clave]

    ruta_manifiesto.write_text(json.dumps(dict(sorted(manifiesto.items())), indent=1) + "\n", encoding="utf-8")
    VIDEO_AUDIO.mkdir(parents=True, exist_ok=True)
    ruta_video.write_text(json.dumps(dict(sorted(man_video.items())), indent=1) + "\n", encoding="utf-8")
    total = sum(v["seg"] for v in manifiesto.values())
    print(f"Voz: {nuevos} frase(s) grabada(s) · {len(manifiesto)} en la app ({total/60:.1f} min) · {len(man_video)} del video")


if __name__ == "__main__":
    main()
