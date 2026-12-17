"""可选入口。已有 Streamlit 环境时，运行 python -m streamlit run app.py。"""
import io

import numpy as np
import streamlit as st
import streamlit.components.v1 as components

import reference
from build import inline


st.set_page_config(page_title="空间偏振全息光刻", layout="wide")
st.markdown("<style>.block-container{padding:2.9rem 1rem 0;max-width:1650px}</style>",
            unsafe_allow_html=True)
lab, check = st.tabs(["光路实验台", "NumPy 独立复核"])
with lab:
    components.html(inline(), height=1370, scrolling=True)

with check:
    st.subheader("图 3.9 的独立复核")
    st.caption("此页独立于光路实验台的参数。固定 325 nm、180 nm、260 nm 胶厚及等振幅 s 偏振。")
    a, b, c = st.columns(3)
    angle = a.number_input("胶内 α（°）", 0.0, 55.0, 34.68, 0.01)
    npr = b.number_input("胶折射率（假设）", 1.5, 2.1, 1.8, 0.001, format="%.3f")
    nsub = c.number_input("石英折射率", 1.3, 2.0, 1.48, 0.001, format="%.3f")
    try:
        opt, minimum = reference.optimum(npr, nsub)
        m0, m = reference.metric([0, angle], npr, nsub)
        intensity = reference.intensity(angle, npr, nsub)
        a.metric("最优旋转角", f"{opt:.4f}°")
        b.metric("最小振幅比", f"{minimum / m0:.4%}")
        c.metric("当前振幅比", f"{m / m0:.4%}")
        st.caption("x = 0 中心线的光强。横轴 z 从石英界面起算，单位 nm。两束入射波振幅均为 1。")
        st.line_chart({"z": reference.Z, "共面": reference.intensity(0, npr, nsub)[:, 200],
                       "当前": intensity[:, 200]}, x="z")
        output = io.StringIO()
        np.savetxt(output, intensity, delimiter=",", fmt="%.10g")
        st.download_button("导出 131 × 401 光强矩阵", output.getvalue(),
                           file_name="reference.csv", mime="text/csv")
    except ValueError as exc:
        st.warning(str(exc))
