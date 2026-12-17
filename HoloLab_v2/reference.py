"""吕浩论文 §3.4 四束平面波基准。只依赖 NumPy，长度单位 nm。

python reference.py
python reference.py --n-pr 1.8 --n-sub 1.48 --alpha 34.68 --csv field.csv

CSV 无表头，行对应 z=0:2:260，列对应 x=-500:2.5:500。z 从胶/石英界面
向胶内为正。两束入射电场各为单位振幅，导出 |E|^2，不归一化或换算曝光剂量。
"""

import argparse

import numpy as np


WAVELENGTH = 325.0
PERIOD = 180.0
PAPER_ANGLE = 34.68
PAPER_RATIO = 0.6084
X = np.linspace(-500, 500, 401)
Z = np.linspace(0, 260, 131)


def waves(alpha, n_pr=1.8, n_sub=1.48):
    """按式 (3-12) 构造两束入射波和两束一次反射波，返回波矢及电场振幅。"""
    if not np.isfinite([n_pr, n_sub]).all() or min(n_pr, n_sub) <= WAVELENGTH / (2 * PERIOD):
        raise ValueError("折射率须使两介质中的设计条纹均可由传播波形成。")
    a = np.deg2rad(np.asarray(alpha, dtype=float))
    if not np.all(np.isfinite(a) & (a >= 0) & (a < np.pi / 2)):
        raise ValueError("旋转角须在 [0°, 90°) 内。")
    st = WAVELENGTH / (2 * PERIOD * n_pr)
    ct = np.sqrt(1 - st**2)
    sa, ca = np.sin(a), np.cos(a)
    direction = np.stack((np.full_like(a, st), -ct * sa, -ct * ca), axis=-1)
    incident = np.stack((np.zeros_like(a), ca, -sa), axis=-1)
    reflected = direction * [1, 1, -1]

    # 式 (3-1)、(3-5)。p 基随传播方向变化，反射端不能沿用入射端的 p。
    s = np.cross(direction, reflected)
    s /= np.linalg.norm(s, axis=-1, keepdims=True)
    p_in, p_out = np.cross(s, direction), np.cross(s, reflected)
    ci = -direction[..., 2]
    sin2_t = (n_pr / n_sub) ** 2 * (1 - ci**2)
    if np.any(sin2_t > 1 + 1e-12):
        raise ValueError("已进入全反射区，超出论文式 (3-15) 的实振幅假设。")
    co = np.sqrt(np.maximum(0, 1 - sin2_t))
    rs = (n_pr * ci - n_sub * co) / (n_pr * ci + n_sub * co)
    rp = (n_sub * ci - n_pr * co) / (n_sub * ci + n_pr * co)
    e_s = rs * np.sum(incident * s, axis=-1)
    e_p = rp * np.sum(incident * p_in, axis=-1)
    echo = e_s[..., None] * s + e_p[..., None] * p_out

    # 第二路由第一路对 yoz 面镜像得到，最后两维为 (光束, xyz)。
    mirror = [-1, 1, 1]
    k = np.stack((direction, direction * mirror, reflected, reflected * mirror), axis=-2)
    e = np.stack((incident, incident, echo, echo * mirror), axis=-2)
    return (2 * np.pi * n_pr / WAVELENGTH) * k, e


def metric(alpha, n_pr=1.8, n_sub=1.48):
    """式 (3-17) 的驻波项振幅 M，支持一组旋转角。"""
    _, e = waves(alpha, n_pr, n_sub)
    return np.abs(np.sum(e[..., 0, 1:] * e[..., 2, 1:], axis=-1))


def optimum(n_pr=1.8, n_sub=1.48):
    """只扫描存在实折射角的区间，先粗扫再局部细扫。"""
    waves(0, n_pr, n_sub)
    if n_pr == n_sub:
        raise ValueError("折射率相同，无界面反射，M/M0 无定义。")
    kx = WAVELENGTH / (2 * PERIOD)
    limit = 89.999999
    if n_pr > n_sub:
        limit = np.rad2deg(np.arccos(np.sqrt((n_pr**2 - n_sub**2) / (n_pr**2 - kx**2))))
    grid = np.linspace(0, limit, 9001)
    i = int(np.argmin(metric(grid, n_pr, n_sub)))
    grid = np.linspace(grid[max(i - 1, 0)], grid[min(i + 1, len(grid) - 1)], 2001)
    m = metric(grid, n_pr, n_sub)
    i = int(np.argmin(m))
    return grid[i], m[i]


def intensity(alpha=PAPER_ANGLE, n_pr=1.8, n_sub=1.48):
    """在 y=0 截面直接相干叠加四束复电场，独立于式 (3-15) 的展开。"""
    k, e = waves(alpha, n_pr, n_sub)
    phase = X[None, :, None] * k[:, 0] + Z[:, None, None] * k[:, 2]
    field = np.exp(1j * phase) @ e
    return np.sum(np.abs(field) ** 2, axis=-1)


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--n-pr", type=float, default=1.8, help="光刻胶假设折射率")
    parser.add_argument("--n-sub", type=float, default=1.48, help="石英假设折射率")
    parser.add_argument("--alpha", type=float, default=PAPER_ANGLE, help="计算与导出角度，默认 34.68 度")
    parser.add_argument("--csv", help="可选的原始光强 CSV 路径")
    args = parser.parse_args()
    indices = args.n_pr, args.n_sub
    try:
        angle, minimum = optimum(*indices)
        m0, m = metric([0, args.alpha], *indices)
        data = intensity(args.alpha, *indices)
    except ValueError as error:
        parser.error(str(error))
    ratio = minimum / m0
    print(f"波长 {WAVELENGTH:g} nm，周期 {PERIOD:g} nm，假设 n_pr={args.n_pr:g}，n_sub={args.n_sub:g}")
    print(f"M(0°)={m0:.10f}，M({args.alpha:g}°)={m:.10f}，M/M0={m/m0:.6%}")
    print(f"扫描最优角 {angle:.6f}°，Mmin={minimum:.10f}，Mmin/M0={ratio:.6%}")
    print(f"论文最优角 {PAPER_ANGLE}°，剩余比例 {PAPER_RATIO:.2%}；"
          f"扫描值与论文之差 {angle - PAPER_ANGLE:+.6f}°，{100 * (ratio - PAPER_RATIO):+.6f} 个百分点")
    print(f"原始 |E|^2 范围 [{data.min():.8f}, {data.max():.8f}]，{len(Z)} 行 × {len(X)} 列")
    if args.csv:
        np.savetxt(args.csv, data, delimiter=",", fmt="%.17g")
        print(f"已导出 {args.csv}")


if __name__ == "__main__":
    main()
