# VGC-FT01 — Isu Banjir Selangor · Scrapbook Documentary (9:16)

Footage edit (all original dialogue kept, no cuts or reordering) in a Scrapbook Documentary style.

## Folder structure
| Path | Contents |
|---|---|
| `src/cues.json` | Timing source for text strips, chapters, clippings, infographics, end card and SFX. |
| `src/kit.tsx` | Theme, torn paper, tape, marker underlines, stop-start motion. |
| `src/Main.tsx` | Footage as a printed photo (full ↔ board), notes, chapters, clippings, end card. |
| `src/Board.tsx` | 6 evidence-board infographics. |
| `scripts/build_audio.py` | Felt piano + warm bass + soft percussion + paper SFX, ducked under dialogue. |
| `scripts/make_paper.py` | Procedural paper texture → `public/paper.jpg`. |
| `scripts/grade_filter.txt` | ffmpeg colour grade applied to the footage. |

## Temporary theme
Paper `#e9dfc9`, ink `#22211f`, accent `#e95632`. Fonts: Inter (OFL) + Permanent Marker (Apache 2.0).

## Rebuild
```bash
npm install
ffmpeg -i SOURCE.MOV -vf "$(cat scripts/grade_filter.txt)" -c:v libx264 -crf 17 -pix_fmt yuv420p -an public/media/main_graded.mp4
ffmpeg -i SOURCE.MOV -vn -af "highpass=f=70,loudnorm=I=-16:TP=-1.5:LRA=11" -ar 48000 -ac 2 public/media/dialogue.wav
ffmpeg -ss 204.6 -i public/media/main_graded.mp4 -frames:v 1 -q:v 2 public/media/lastframe.jpg
python3 scripts/make_paper.py public/paper.jpg      # needs numpy + pillow
python3 scripts/build_audio.py                      # needs numpy + scipy
ffmpeg -i out/mix_raw.wav -af "loudnorm=I=-14:TP=-1.5:LRA=11,alimiter=limit=0.84:level=false" -ar 48000 out/mix_final.wav
npx remotion render src/index.ts Main out/video_noaudio.mp4 --muted --concurrency=4
ffmpeg -i out/video_noaudio.mp4 -i out/mix_final.wav -map 0:v -map 1:a -c:v copy -c:a aac -b:a 192k -shortest out/preview.mp4
```
