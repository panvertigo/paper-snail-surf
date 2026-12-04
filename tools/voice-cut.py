# Cuts voice takes into voice/<kind><n>.m4a + voice/voice.json. usage: python tools/voice-cut.py <segs or voice-edit.json> voice/raw voice  (segs from tools/voice-seg.py, or voice-edit.json from tools/voice-editor.html: {cuts, fx}; fx goes into voice.json as _fx)
import sys, json, subprocess, os, numpy as np, imageio_ffmpeg
FF = imageio_ffmpeg.get_ffmpeg_exe(); SR = 44100
segs = json.load(open(sys.argv[1])); src, dst = sys.argv[2], sys.argv[3]
FX = segs.get('fx') if 'cuts' in segs else None
if 'cuts' in segs: segs = segs['cuts']
KEY = {'Bing_jump-long_air': 'air', 'Falling': 'fall', 'Finish': 'finish', 'High_speed': 'speed', 'Hitting_a_gate': 'gate', 'Landing_on_a_ramp_2': 'land', 'Rocket_boost': 'rocket', 'Run-start': 'start'}
MAXLEN = {'fall': 2.6, 'finish': 3.0}
os.makedirs(dst, exist_ok=True); man = {}; report = []
import glob
for old in glob.glob(dst + '/*.m4a'): os.remove(old)  # a fresh set every run
def take_db(path, a, b):  # 90th-percentile 10 ms RMS of a take, in dB (same measure as the gain below)
    raw = subprocess.run([FF, '-v', 'error', '-ss', str(a), '-to', str(b), '-i', path, '-ac', '1', '-ar', str(SR), '-af', 'highpass=f=90,afftdn=nf=-45', '-f', 'f32le', '-'], capture_output=True).stdout
    x = np.frombuffer(raw, np.float32); nn = len(x) // 441
    return 20 * np.log10(max(np.percentile(np.sqrt(np.mean(x[:nn*441].reshape(nn, 441) ** 2, axis=1)), 90), 1e-6))
def tame(x):  # resonance tamer (Jeffry 2026-12-04: some lines rang oddly): per 23 ms frame, any frequency more than 18 dB over its local spectral median (about 1/3 octave) is turned down 2:1, at most 8 dB. Held vowels had one harmonic 30-45 dB proud, which rings once pitched up.
    from scipy.signal import stft, istft
    from scipy.ndimage import median_filter, uniform_filter1d
    f, _, Z = stft(x, SR, nperseg=1024, noverlap=768); m = 20 * np.log10(np.abs(Z) + 1e-9)
    w = np.clip((f / 4).astype(int) // 43 * 2 + 1, 15, 41)  # window grows with frequency
    env = np.empty_like(m)
    for wi in np.unique(w): env[w == wi] = median_filter(m, size=(wi, 1), mode='nearest')[w == wi]
    cut = np.clip((m - env - 18) / 2, 0, 8); cut = uniform_filter1d(cut, 3, axis=1)
    y = istft(Z * 10 ** (-cut / 20), SR, nperseg=1024, noverlap=768)[1][:len(x)]
    return np.pad(y, (0, len(x) - len(y))).astype(np.float32)
def comp(x):  # gentle compressor so a take's quiet tail and loud burst sit closer: 3:1 above 8 dB under the take's loud level (90th percentile 10 ms RMS), 3 ms attack, 80 ms release; the take's loud level is restored after
    e = np.abs(x).astype(np.float64); env = np.empty_like(e); a, r, v = np.exp(-1 / (0.003 * SR)), np.exp(-1 / (0.08 * SR)), 0.0
    for i, s in enumerate(e): v = a * v + (1 - a) * s if s > v else r * v + (1 - r) * s; env[i] = v
    nn = len(x) // 441; thr = 20 * np.log10(max(np.percentile(np.sqrt(np.mean(x[:nn*441].reshape(nn, 441) ** 2, axis=1)), 90), 1e-6)) - 8 + 3  # +3: peak envelope sits about 3 dB over RMS
    d = 20 * np.log10(env + 1e-9); g = np.where(d > thr, -(d - thr) * (1 - 1 / 3), 0)
    return (x * 10 ** (g / 20)).astype(np.float32)
def loud(x): nn = len(x) // 441; return np.percentile(np.sqrt(np.mean(x[:nn*441].reshape(nn, 441) ** 2, axis=1)), 90)
MED = {}
for name, d in segs.items():
    if d.get('manual'): k = d.get('kind') or KEY.get(name) or name.lower(); MED.setdefault(k, []).extend(take_db(glob.glob('%s/%s.*' % (src, name))[0], a, b) for a, b, m in d['segs'])
MED = {k: float(np.median(v)) for k, v in MED.items() if v}
for name, d in segs.items():
    k = d.get('kind') or KEY.get(name) or name.lower(); best = max([s[2] for s in d['segs']] or [0]); n = len(man.get(k, [])); man.setdefault(k, [])
    for a, b, m in d['segs']:
        L = b - a; why = ''
        if L > MAXLEN.get(k, 2.2): why = 'too long (talk/giggle?)'
        elif L < 0.15: why = 'too short'
        elif m < best - 15: why = 'too quiet (background)'
        if d.get('manual'): why = ''  # drawn by hand in tools/voice-editor.html: keep exactly
        if why: report.append('%s %.2f-%.2f dropped: %s' % (name, a, b, why)); continue
        n += 1; out = '%s/%s%d.m4a' % (dst, k, n)
        t0, t1 = (a, b) if d.get('manual') else (max(0, a - 0.06), min(d['dur'], b + 0.15))
        raw = subprocess.run([FF, '-v', 'error', '-ss', str(t0), '-to', str(t1), '-i', glob.glob('%s/%s.*' % (src, name))[0], '-ac', '1', '-ar', str(SR), '-af', 'highpass=f=90,afftdn=nf=-45', '-f', 'f32le', '-'], capture_output=True).stdout
        x = np.frombuffer(raw, np.float32).copy()
        hop = 441; nn = len(x) // hop; e0 = 20 * np.log10(np.sqrt(np.mean(x[:nn*hop].reshape(nn, hop) ** 2, axis=1)) + 1e-9)
        on = int(np.argmax(e0 > e0.max() - 30)); x = x[max(0, on - 1) * hop:]  # start 10 ms before the voice: the take's lead-in (and the denoiser's delay) made lines feel late
        L0 = loud(x); x = comp(tame(x)); x *= L0 / max(loud(x), 1e-9)  # same loud level as before, so the editor's volume sliders still match
        fi, fo = int(0.005 * SR), int(0.06 * SR); x[:fi] *= np.linspace(0, 1, fi); x[-fo:] *= np.linspace(1, 0, fo)
        hop = 441; nn = len(x) // hop; e = np.sqrt(np.mean(x[:nn*hop].reshape(nn, hop) ** 2, axis=1)); rms = np.percentile(e, 90)
        if d.get('manual'):  # voice-editor takes: keep the recording's level (the editor's volume sliders were set against it), only pull outlier takes toward their category's median, at most 6 dB (tools/voice-editor.html previews the same)
            g = 10 ** (np.clip(MED[k] - 20 * np.log10(max(rms, 1e-6)), -6, 6) / 20)
        else: g = 10 ** (-16 / 20) / max(rms, 1e-6)  # auto-cut takes: all to -16 dB
        g = min(g, 0.89 / max(np.abs(x).max(), 1e-6)); x = np.clip(x * g, -1, 1).astype(np.float32)
        subprocess.run([FF, '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'aac', '-b:a', '80k', out], input=x.tobytes(), check=True)
        man[k].append({'f': os.path.basename(out), 'src': '%s %.2f-%.2f' % (name, a, b), 'len': round(t1 - t0, 2)})
if FX: man['_fx'] = FX
json.dump(man, open(dst + '/voice.json', 'w'), indent=1)
print('\n'.join(report)); print({k: len(v) for k, v in man.items()})
