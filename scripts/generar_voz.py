#!/usr/bin/env python3
"""MV Tránsito · graba la voz de Vera (rioplatense) una sola vez.

Por qué así: la voz del navegador depende del teléfono de cada persona (suena robótica y arranca con
demora). Acá se sintetiza cada frase fija UNA vez y se distribuye como MP3: al tocar, suena al
instante. Motor: Piper (offline, MIT) con la voz `es_AR-daniela-high`, la misma rioplatense que usa
el material de MV Kobra AI.

Solo regraba lo que cambió: compara la huella del texto y los ajustes de la voz con los del manifiesto.
Una frase grabada por una persona (`npm run voz:importar`) no se pisa con la voz sintética mientras
su texto siga igual; si el texto cambia, se avisa que hay que regrabarla y mientras tanto suena Piper.

Cómo se busca que suene natural y no "leído":
  - ritmo un poco más lento que el de lectura (length_scale) y más variación en la duración de los
    sonidos (noise_w): menos regular, menos de máquina;
  - pausas reales entre oraciones; las respuestas se escriben en oraciones cortas, como se habla;
  - sin silencio al principio (la frase arranca apenas se toca) y volumen parejo entre todas.

Requisitos (herramientas de generación, no dependencias de la app):
    pip install piper-tts        y ffmpeg en el PATH
    PIPER_VOICES_DIR=<carpeta con es_AR-daniela-high.onnx y su .json>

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
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
AUDIO = Path(os.environ.get("MVT_AUDIO_DIR", RAIZ / "web" / "app" / "audio"))
VIDEO_AUDIO = Path(os.environ.get("MVT_VIDEO_AUDIO_DIR", RAIZ / "scripts" / ".video_audio"))   # narración del video: no viaja en la app
VOZ = "es_AR-daniela-high"
VOCES = Path(os.environ.get("PIPER_VOICES_DIR", Path(tempfile.gettempdir()) / "piper_voices"))
# Ajustes de la voz. Si cambian, se regraban todas las frases sintéticas (no las de una persona).
AJUSTES = {"length_scale": "1.08", "noise_scale": "0.667", "noise_w": "0.9", "sentence_silence": "0.42"}
MOTOR = f"piper:{VOZ}:" + ":".join(f"{k}={v}" for k, v in AJUSTES.items())
# Arranque sin silencio (se dejan 15 ms para no cortar la primera consonante), graves de más afuera,
# volumen parejo y un respiro mínimo al final para que no corte seco.
FILTRO = ("silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.015,"
          "highpass=f=70,loudnorm=I=-17:TP=-1.5:LRA=11,apad=pad_dur=0.12")


def sintetizar(texto: str, destino_mp3: Path) -> float:
    modelo = VOCES / f"{VOZ}.onnx"
    if not modelo.exists():
        raise SystemExit(f"Falta la voz {modelo}. Bajala de huggingface.co/rhasspy/piper-voices "
                         f"(es/es_AR/daniela/high) y apuntá PIPER_VOICES_DIR a su carpeta.")
    with tempfile.TemporaryDirectory() as tmp:
        wav = Path(tmp) / "f.wav"
        subprocess.run(
            [sys.executable, "-m", "piper", "-m", str(modelo), "-f", str(wav),
             "--length-scale", AJUSTES["length_scale"], "--noise-scale", AJUSTES["noise_scale"],
             "--noise-w-scale", AJUSTES["noise_w"], "--sentence-silence", AJUSTES["sentence_silence"]],
            input=texto.encode("utf-8"), check=True, capture_output=True)
        destino_mp3.parent.mkdir(parents=True, exist_ok=True)
        subprocess.run(
            ["ffmpeg", "-y", "-loglevel", "error", "-i", str(wav), "-af", FILTRO,
             "-ac", "1", "-ar", "22050", "-b:a", "48k", str(destino_mp3)],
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
