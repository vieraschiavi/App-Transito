#!/usr/bin/env python3
"""MV Tránsito · importa la voz de Vera grabada por una persona.

La voz sintética nunca suena del todo humana. Para que Vera tenga la voz de una locutora, alcanza con
grabar las frases del guion (docs/guion-locucion.html, se arma con `npm run voz:guion`) y pasar los
archivos por acá. Cada archivo se llama como la frase: `paso_heridos.wav`, `kb_plazos.m4a`…

Qué hace con cada grabación:
  - le saca el silencio del principio y del final (la frase arranca apenas se toca),
  - corta los graves de más (golpes del micrófono, ruido de calle) y, con --limpiar, baja el ruido de fondo,
  - deja el volumen parejo con el resto de las frases,
  - la guarda como MP3 y la anota en el manifiesto como `locucion`: `npm run voz` ya no la pisa con
    la voz sintética mientras el texto de esa frase no cambie.

Uso:
    python3 scripts/importar_locucion.py <carpeta con las grabaciones> [--limpiar]
    (variables MVT_AUDIO_DIR y MVT_VIDEO_AUDIO_DIR: otras carpetas de destino, para pruebas)

Requisito: ffmpeg y ffprobe en el PATH.
"""
from __future__ import annotations

import hashlib
import json
import os
import subprocess
import sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
AUDIO = Path(os.environ.get("MVT_AUDIO_DIR", RAIZ / "web" / "app" / "audio"))
VIDEO_AUDIO = Path(os.environ.get("MVT_VIDEO_AUDIO_DIR", RAIZ / "scripts" / ".video_audio"))
EXTENSIONES = {".wav", ".m4a", ".mp3", ".flac", ".ogg", ".aac", ".opus", ".webm"}
MINIMO_SEGUNDOS = 0.4
FILTRO_BASE = [
    "highpass=f=70",
    # Silencio del principio y, dando vuelta el audio, el del final.
    "silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.03",
    "areverse",
    "silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.08",
    "areverse",
    "loudnorm=I=-17:TP=-1.5:LRA=11",
    "apad=pad_dur=0.12",
]


def duracion(archivo: Path) -> float:
    salida = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(archivo)],
                            check=True, capture_output=True, text=True).stdout.strip()
    return round(float(salida), 2)


def procesar(origen: Path, destino: Path, limpiar: bool) -> float:
    filtros = (["afftdn=nf=-25"] if limpiar else []) + FILTRO_BASE
    destino.parent.mkdir(parents=True, exist_ok=True)
    temporal = destino.with_suffix(".tmp.mp3")
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(origen), "-af", ",".join(filtros),
                    "-ac", "1", "-ar", "44100", "-b:a", "64k", str(temporal)], check=True)
    seg = duracion(temporal)
    if seg < MINIMO_SEGUNDOS:
        temporal.unlink(missing_ok=True)
        raise ValueError(f"quedó en {seg:.2f} s después de sacarle el silencio: ¿el archivo está vacío o muy bajo?")
    temporal.replace(destino)
    return seg


def main() -> int:
    argumentos = [a for a in sys.argv[1:] if not a.startswith("--")]
    if len(argumentos) != 1:
        print(__doc__)
        return 2
    carpeta = Path(argumentos[0])
    limpiar = "--limpiar" in sys.argv
    guion = {i["id"]: i for i in json.loads((AUDIO / "guion.json").read_text(encoding="utf-8"))}
    ruta_man = AUDIO / "manifest.json"
    ruta_video = VIDEO_AUDIO / "manifest.json"
    manifiesto = json.loads(ruta_man.read_text(encoding="utf-8")) if ruta_man.exists() else {}
    man_video = json.loads(ruta_video.read_text(encoding="utf-8")) if ruta_video.exists() else {}

    importadas, problemas = [], []
    for archivo in sorted(carpeta.iterdir()):
        if archivo.suffix.lower() not in EXTENSIONES:
            continue
        item = guion.get(archivo.stem)
        if not item:
            problemas.append(f"{archivo.name}: no hay ninguna frase con ese nombre en el guion")
            continue
        es_video = bool(item.get("soloVideo"))
        destino = (VIDEO_AUDIO if es_video else AUDIO) / f"{item['id']}.mp3"
        try:
            seg = procesar(archivo, destino, limpiar)
        except (ValueError, subprocess.CalledProcessError) as error:
            problemas.append(f"{archivo.name}: {error}")
            continue
        entrada = {"hash": item["hash"], "seg": seg, "archivo": hashlib.sha256(destino.read_bytes()).hexdigest()[:16], "fuente": "locucion"}
        (man_video if es_video else manifiesto)[item["id"]] = entrada
        importadas.append(f"{item['id']} ({seg:.1f} s)")

    ruta_man.write_text(json.dumps(dict(sorted(manifiesto.items())), indent=1) + "\n", encoding="utf-8")
    VIDEO_AUDIO.mkdir(parents=True, exist_ok=True)
    ruta_video.write_text(json.dumps(dict(sorted(man_video.items())), indent=1) + "\n", encoding="utf-8")

    todas = {**manifiesto, **man_video}
    faltan = [i for i in guion if todas.get(i, {}).get("fuente") != "locucion"]
    print(f"Locución: {len(importadas)} frase(s) importada(s).")
    for linea in importadas:
        print(f"  ✓ {linea}")
    for linea in problemas:
        print(f"  ✗ {linea}")
    print(f"Con voz de persona: {len(guion) - len(faltan)} de {len(guion)} frases."
          + (f" Faltan: {', '.join(faltan[:8])}{'…' if len(faltan) > 8 else ''}" if faltan else ""))
    if importadas:
        print("Después: `npm run precache` (o `npm run voz`) para que la copia sin señal tome los audios nuevos.")
    return 1 if problemas else 0


if __name__ == "__main__":
    sys.exit(main())
