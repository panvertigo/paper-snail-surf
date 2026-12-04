# Full songs that start partway in (Jeffry 2026-12-04): each is cut at an exact sample from the original and given a 3 ms fade-in, so the first note is clean
# (seeking an <audio> element into an MP3 is not sample-accurate on iPhone, so the cut is baked into the file). music.js plays them as Web Audio buffers from startOffset (the encoder's 0.0251 s padding).
# usage: python tools/cut-full.py   (needs: pip install librosa lameenc imageio-ffmpeg)
import os, re, subprocess, numpy as np, librosa, lameenc, imageio_ffmpeg
MUS = os.path.join(os.path.dirname(__file__), '..', 'music'); SR = 44100; BAR = 240 / 140.0
CUTS = {
  # Transit: the windmill's track, from the first clean piano note after the riser's tail (194.5 s, same cut as windmill_track in tools/cut-windmill.py) to the end.
  'windmill': ('The Old Windmill in My Palm.mp3', 194.5),
  # Grand descent: Chicago from bar 5 (grid 0.085 + 1 beat, plus 4 bars = 7.371 s), the first sustained piano note, same cut as chicago_k02 in tools/cut-music.py.
  'chicago': ('5 Chicago Meditation (radio edit).mp3', 0.085 + 60 / 140.0 + 4 * BAR),
}
FF = imageio_ffmpeg.get_ffmpeg_exe()
for name, (src, t0) in CUTS.items():
    y, _ = librosa.load(os.path.join(MUS, src), sr=SR, mono=False)
    seg = y[:, int(round(t0 * SR)):].copy(); seg[:, :132] *= np.linspace(0, 1, 132)
    e = lameenc.Encoder(); e.set_bit_rate(320); e.set_in_sample_rate(SR); e.set_channels(2); e.set_quality(0)
    pcm = (np.clip(seg.T, -1, 1) * 32767).astype(np.int16).tobytes(); out = os.path.join(MUS, 'full', name + '.mp3')
    open(out, 'wb').write(e.encode(pcm) + e.flush())
    r = subprocess.run([FF, '-i', out, '-af', 'loudnorm=print_format=summary', '-f', 'null', '-'], capture_output=True, text=True).stderr
    lufs = float(re.search(r'Input Integrated:\s+(-?[\d.]+)', r).group(1))
    print('%s: %.3f s to end (%.1f s), %.1f LUFS, gain for -10 LUFS: %.2f dB' % (name, t0, seg.shape[1] / SR, lufs, min(0, -10 - lufs)))
