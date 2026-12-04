# Auto-detects voice takes by loudness. usage: python tools/voice-seg.py voice/raw segs.json
import sys, subprocess, numpy as np, imageio_ffmpeg, glob, os, json
FF = imageio_ffmpeg.get_ffmpeg_exe(); SR = 44100
def load(p):
    raw = subprocess.run([FF, '-v', 'error', '-i', p, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True).stdout
    return np.frombuffer(raw, np.float32)
out = {}
for p in sorted(glob.glob(sys.argv[1] + '/*.m4a')):
    x = load(p); hop = 441; n = len(x) // hop
    e = np.sqrt(np.mean(x[:n*hop].reshape(n, hop) ** 2, axis=1) + 1e-12); db = 20 * np.log10(e)
    floor = np.percentile(db, 15); peak = np.percentile(db, 99.5)
    thr = floor + max(10, (peak - floor) * 0.35)
    on = db > thr; segs = []; i = 0
    while i < n:
        if on[i]:
            j = i
            while j < n and (on[j] or np.any(on[j:j+25])): j += 1
            segs.append([i, j]); i = j
        else: i += 1
    segs = [s for s in segs if s[1] - s[0] >= 12]
    name = os.path.basename(p)[:-4]
    out[name] = {'dur': len(x)/SR, 'floor': round(float(floor),1), 'peak': round(float(peak),1), 'segs': [[s[0]/100, s[1]/100, round(float(db[s[0]:s[1]].max()),1)] for s in segs]}
    print(name, 'dur %.1f floor %.1f peak %.1f n=%d' % (len(x)/SR, floor, peak, len(segs)))
    print('   ', ' '.join('%.2f-%.2f(%.0f)' % (a, b, m) for a, b, m in out[name]['segs']))
json.dump(out, open(sys.argv[2], 'w'))
