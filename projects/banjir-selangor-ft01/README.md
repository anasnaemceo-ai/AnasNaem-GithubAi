# VGC-FT01 — Isu Banjir Selangor (Edit Footage · 9:16)

Preview edit for the talking-head footage on the Selangor floods issue.
Visual direction: Kinetic Typography (type-led, phrase accents).

## Folder structure
| Path | Contents |
|---|---|
| `src/cues.json` | **Single source of timing** for text, inserts, punch-ins, end card and SFX. Edit wording or timing here. |
| `src/Main.tsx` | Remotion composition (layout, motion, colours). |
| `scripts/build_audio.py` | Procedural soundtrack + SFX, ducked under dialogue (reads `cues.json`). |
| `scripts/transcript_auto.json` | Automatic transcript (faster-whisper, word-level). **Not checked by a human; contains spelling errors.** |
| `public/media/` | Insert screenshots (copies) + proxy/dialogue derived from the original footage (not in git). |
| `out/` | Render output (not in git). |

## Temporary theme
No brand assets were supplied. Background `#191921`, text `#ffffff`, accent `#c9ff45`, font Inter (OFL) weights 400/800/900.

## Rebuild
```bash
npm install
# media (from the original MOV, not overwritten):
ffmpeg -i SOURCE.MOV -c:v libx264 -crf 18 -pix_fmt yuv420p -an public/media/main_proxy.mp4
ffmpeg -i SOURCE.MOV -vn -af "highpass=f=70,loudnorm=I=-16:TP=-1.5:LRA=11" -ar 48000 -ac 2 public/media/dialogue.wav
# audio (needs numpy + scipy)
python3 scripts/build_audio.py
ffmpeg -i out/mix_raw.wav -af "loudnorm=I=-14:TP=-1.5:LRA=11,alimiter=limit=0.84:level=false" -ar 48000 out/mix_final.wav
# video
npx remotion render src/index.ts Main out/video_noaudio.mp4 --muted --concurrency=4
ffmpeg -i out/video_noaudio.mp4 -i out/mix_final.wav -map 0:v -map 1:a -c:v copy -c:a aac -b:a 192k -shortest out/preview.mp4
```
`remotion.config.ts` points to the Chromium preinstalled in the cloud session; change or remove `setBrowserExecutable` when running on another machine.
