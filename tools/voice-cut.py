import sys, json, subprocess, os, numpy as np, imageio_ffmpeg
FF = imageio_ffmpeg.get_ffmpeg_exe(); SR = 44100
segs = json.load(open(sys.argv[1])); src, dst = sys.argv[2], sys.argv[3]
KEY = {'Bing_jump-long_air': 'air', 'Falling': 'fall', 'Finish': 'finish', 'High_speed': 'speed', 'Hitting_a_gate': 'gate', 'Landing_on_a_ramp_2': 'land', 'Rocket_boost': 'rocket', 'Run-start': 'start'}
MAXLEN = {'fall': 2.6, 'finish': 3.0}
os.makedirs(dst, exist_ok=True); man = {}; report = []
for name, d in segs.items():
    k = KEY[name]; best = max(s[2] for s in d['segs']); n = 0; man[k] = []
    for a, b, m in d['segs']:
        L = b - a; why = ''
        if L > MAXLEN.get(k, 2.2): why = 'too long (talk/giggle?)'
        elif L < 0.15: why = 'too short'
        elif m < best - 15: why = 'too quiet (background)'
        if why: report.append('%s %.2f-%.2f dropped: %s' % (name, a, b, why)); continue
        n += 1; out = '%s/%s%d.m4a' % (dst, k, n)
        t0 = max(0, a - 0.06); t1 = min(d['dur'], b + 0.15)
        raw = subprocess.run([FF, '-v', 'error', '-ss', str(t0), '-to', str(t1), '-i', '%s/%s.m4a' % (src, name), '-ac', '1', '-ar', str(SR), '-af', 'highpass=f=90,afftdn=nf=-45', '-f', 'f32le', '-'], capture_output=True).stdout
        x = np.frombuffer(raw, np.float32).copy()
        fi, fo = int(0.01 * SR), int(0.06 * SR); x[:fi] *= np.linspace(0, 1, fi); x[-fo:] *= np.linspace(1, 0, fo)
        hop = 441; nn = len(x) // hop; e = np.sqrt(np.mean(x[:nn*hop].reshape(nn, hop) ** 2, axis=1)); rms = np.percentile(e, 90)
        g = min(10 ** (-16 / 20) / max(rms, 1e-6), 0.89 / max(np.abs(x).max(), 1e-6)); x = np.clip(x * g, -1, 1).astype(np.float32)
        subprocess.run([FF, '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'aac', '-b:a', '80k', out], input=x.tobytes(), check=True)
        man[k].append({'f': os.path.basename(out), 'src': '%s %.2f-%.2f' % (name, a, b), 'len': round(t1 - t0, 2)})
json.dump(man, open(dst + '/voice.json', 'w'), indent=1)
print('\n'.join(report)); print({k: len(v) for k, v in man.items()})
