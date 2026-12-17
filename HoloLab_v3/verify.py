"""在本目录或其他目录运行 python verify.py。依赖 Node.js、Python 和 NumPy。

直接执行浏览器使用的 model.js，再以 reference.py 的独立复矢量算法校验。
不读写仿真配置或数据文件。
"""

import base64
import json
from pathlib import Path
import subprocess
import sys

import numpy as np

sys.dont_write_bytecode = True
if __package__:
    from . import reference as ref
else:
    import reference as ref


# 将原始双精度数组传回 Python，避免舍入及浏览器绘图插值影响。
NODE = r"""
require('./model.js');
const H = globalThis.Holo;
const runs = JSON.parse(require('fs').readFileSync(0, 'utf8'));
const result = {};
for (const [name, options] of Object.entries(runs)) {
  const p = {...H.defaults, mode:'ideal', reflect:true, absorb:0, ...options};
  const t = H.train(p);
  if (p.mode==='ideal' && t.up>0) p.balance = t.down/t.up;
  const s=H.solve(p), f=H.process(s);
  const {I0,dose,M,period,alpha,arms,vis,sweep}=s;
  const samples=[[0,0],[75,88],[-317.5,222],[500,260]].map(
    ([x,z])=>[x,z,s.intensity(x,z),s.phase(x,z)]);
  result[name]={p,I0,dose,M,period,alpha,arms,vis,samples,
    opt:sweep.opt,min:sweep.min,base:sweep.base,theta:s.t.theta,
    depth:f.depth,quartz:f.quartzDepth,left:f.left,
    grid:Buffer.from(f.I.buffer,f.I.byteOffset,f.I.byteLength).toString('base64')};
}
process.stdout.write(JSON.stringify(result));
"""


def run_cases():
    cases = {
        "ideal": {}, "zero": {"alpha": 0}, "tilted": {"alpha": 42},
        "indices": {"npr": 1.78, "nsub": 1.50},
        "trace": {"mode": "trace"}, "turn": {"mode": "trace", "theta1": 34, "hwp": 28},
        "double_time": {"time": 140}, "double_power": {"power": 100},
        "no_echo": {"reflect": False}, "matched": {"nsub": 1.8},
        "closed": {"shutter": False}, "blocked": {"diam": 1}, "single": {"lloyd": False},
    }
    process = subprocess.run(
        ["node", "-e", NODE], cwd=Path(__file__).resolve().parent, input=json.dumps(cases),
        stdout=subprocess.PIPE, encoding="utf-8", check=True, timeout=60,
    )
    results = json.loads(process.stdout)
    for case in results.values():
        raw = base64.b64decode(case["grid"])
        case["grid"] = np.frombuffer(raw, dtype=np.float64).reshape(len(ref.Z), len(ref.X))
    return results


def close(actual, expected, label, tol=2e-11):
    np.testing.assert_allclose(actual, expected, atol=tol, rtol=0, equal_nan=False, err_msg=label)


def check_ideal(case):
    p = case["p"]
    a, indices = p["alpha"], (p["npr"], p["nsub"])
    close(case["period"], ref.PERIOD, "period")
    close(case["vis"], 1, "balanced visibility")
    close(case["M"], ref.metric(a, *indices), "reflection amplitude")
    k, e = ref.waves(a, *indices)
    for x, z, intensity, phase in case["samples"]:
        ey = np.exp(1j * (k[:, 0]*x + k[:, 2]*z)) @ e[:, 1]
        close(np.exp(1j*phase), ey/abs(ey), "Ey phase")
        close(intensity, case["grid"][int(z/2), int((x+500)/2.5)], "point vs grid")
    # 两路等功率后，每路入射辐照度为 I0/2，reference 的两路振幅均为 1。
    raw = case["grid"] / (case["I0"]/2)
    expected = ref.intensity(a, *indices)
    close(raw, expected, "four-wave intensity")
    return float(np.max(np.abs(raw - expected)))


def check_trace(case):
    """先把矢量转入同一坐标系，再独立检查每个界面的切向波矢与透射率。"""
    p = case["p"]
    n = [1.0, p["npri"], p["nliq"], p["npr"]]
    angle = np.deg2rad(-p["phi"])
    c, s = np.cos(angle), np.sin(angle)
    rotation = np.array([[1, 0, 0], [0, c, -s], [0, s, c]])
    close(case["theta"], 90-2*(p["theta1"]-p["theta2"]), "mirror angle")
    for sign, arm in zip((1, -1), case["arms"]):
        side = [sign*p["nx"], p["ny"], np.sqrt(1-p["nx"]**2-p["ny"]**2)]
        layers = arm["layers"]
        close(len(layers), 4, "layer count")
        k, e = np.array(layers[0]["k"]), np.array(layers[0]["E"])
        total = 1
        for j, normal in enumerate((side, [0, 0, 1], [0, 0, 1])):
            if j == 1:
                k, e = rotation @ k, rotation @ e
            out = layers[j+1]
            kt, et = np.array(out["k"]), np.array(out["E"])
            close(np.linalg.norm(kt), 1, "unit propagation vector")
            close(kt @ et, 0, "transverse polarization")
            close(np.cross(n[j]*k - n[j+1]*kt, normal), 0, "vector Snell")
            ci, ct = -k @ normal, -kt @ normal
            if min(ci, ct) <= 0:
                raise AssertionError("backwards ray")
            close([out["i"], out["t"]], np.rad2deg(np.arccos([ci, ct])), "angles")
            transmitted = n[j+1]*ct*(et @ et)/(n[j]*ci*(e @ e))
            close(out["T"], transmitted, "power transmittance")
            if not 0 < transmitted <= 1 + 1e-12:
                raise AssertionError("non-passive interface")
            total *= transmitted
            k, e = kt, et
        close(arm["T"], total, "net transmittance")
        close(arm["pol"], e/np.linalg.norm(e), "film polarization")
        close(case["alpha"], np.rad2deg(np.arctan2(-k[1], -k[2])), "internal angle")
        close(case["period"], p["lambda"]/(2*n[-1]*abs(k[0])), "internal period")


def main():
    runs = run_cases()
    worst = max(check_ideal(runs[name]) for name in ("ideal", "zero", "tilted", "indices"))
    print(f"PASS  4 x 131 x 401 samples, max |delta I| = {worst:.3g}")
    ideal = runs["ideal"]
    angle, minimum = ref.optimum()
    close(ideal["opt"], angle, "optimum, half of JS fine step", 0.000251)
    close(ideal["min"], minimum, "minimum", 1e-9)
    close(ideal["base"], ref.metric(0), "M(0)")
    print(f"PASS  optimum JS {ideal['opt']:.6f} deg, NumPy {angle:.6f} deg")

    trace = runs["trace"]
    check_trace(trace)
    check_trace(runs["turn"])
    close([trace["I0"], trace["dose"]], [220, 15.4], "nominal exposure")
    print(f"PASS  Snell / transversality / flux, period {trace['period']:.6f} nm")
    close(ideal["dose"], ideal["I0"]*70/1000, "exposure units")
    for name, factor in (("double_time", 1), ("double_power", 2)):
        close(runs[name]["dose"], 2*ideal["dose"], "dose linearity")
        close(runs[name]["grid"], factor*ideal["grid"], "instantaneous intensity")
    close(runs["double_time"]["left"], runs["double_power"]["left"], "equal dose")
    print("PASS  linear exposure and equivalent development")

    for name in ("no_echo", "matched"):
        case = runs[name]
        close(case["M"], 0, "standing-wave cancellation")
        expected = case["I0"]*(1+np.cos(2*np.pi*ref.X/ref.PERIOD))
        close(case["grid"], np.broadcast_to(expected, case["grid"].shape), "no z modulation")
    for name in ("closed", "blocked"):
        case = runs[name]
        close([case["dose"], case["depth"], case["quartz"]], 0, "no exposure")
        close(case["left"], case["p"]["height"], "intact resist")
    close(runs["blocked"]["grid"], 0, "blocked aperture")
    close(runs["single"]["vis"], 0, "single-arm visibility")
    close(np.ptp(runs["single"]["grid"], axis=1), 0, "no x fringes")
    print("PASS  no reflection, matched indices, shutter, aperture and single arm")


if __name__ == "__main__":
    main()
