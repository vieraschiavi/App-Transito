#!/usr/bin/env python3
"""MV Tránsito · narración de los videos de TikTok con la voz de Vera.

Misma voz y mismo filtro que la app (generar_voz.py), un poco más rápida: en un video corto el ritmo de la
app (pensado para alguien que acaba de chocar) se siente lento. Lee un JSON con [{"id", "texto"}] y deja
<id>.mp3 en la carpeta de salida, más manifest.json con la duración de cada uno. Lo que no cambió no se
vuelve a sintetizar.

Uso: python3 scripts/voz_tiktok.py <frases.json> <carpeta de salida>
"""
from __future__ import annotations

import hashlib
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import generar_voz as gv  # noqa: E402  (misma voz, mismo filtro)

AJUSTES = {**gv.AJUSTES, "length_scale": "0.98", "sentence_silence": "0.28"}
MOTOR = f"piper:{gv.VOZ}:" + ":".join(f"{k}={v}" for k, v in AJUSTES.items()) + ":tiktok"


def main() -> None:
    if len(sys.argv) != 3:
        raise SystemExit(__doc__)
    frases = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
    salida = Path(sys.argv[2])
    salida.mkdir(parents=True, exist_ok=True)
    ruta_manifiesto = salida / "manifest.json"
    manifiesto = json.loads(ruta_manifiesto.read_text(encoding="utf-8")) if ruta_manifiesto.exists() else {}
    gv.AJUSTES = AJUSTES   # sintetizar() lee los ajustes del módulo
    nuevas = 0
    for f in frases:
        huella = hashlib.sha256(f"{MOTOR}\n{f['texto']}".encode("utf-8")).hexdigest()[:16]
        mp3 = salida / f"{f['id']}.mp3"
        previo = manifiesto.get(f["id"])
        if previo and previo.get("huella") == huella and mp3.exists():
            continue
        seg = gv.sintetizar(f["texto"], mp3)
        manifiesto[f["id"]] = {"huella": huella, "seg": seg}
        nuevas += 1
    ruta_manifiesto.write_text(json.dumps(manifiesto, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"Voz TikTok: {nuevas} frase(s) nuevas · {len(frases)} en total")


if __name__ == "__main__":
    main()
