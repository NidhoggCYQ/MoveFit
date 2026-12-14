# -*- coding: utf-8 -*-
"""
将开源 3D 人体肌肉模型 (heatsy-app/heatsy-body-model, CC BY-SA 4.0, 源自 Z-Anatomy / BodyParts3D)
烘焙为 MoveFit 三端通用（HarmonyOS NEXT / Android APK / iOS PWA）离线极速加载网格包：
  - app/static/muscle3d/body_mesh.js  (gzip + base64，规避 ArkWeb file:// CORS 限制，零外部依赖)
  - app/static/muscle3d/ATTRIBUTION.txt (完整 CC BY-SA 4.0 版权署名声明)

只保留静态渲染所需属性：POSITION(i16x3), NORMAL(i8x3), _FIBER(i8x3), _TENDON(u8), _PART_ID(u8), INDICES(u32)
剔除 56 根骨骼蒙皮权重，保持 100% 原始 79,658 顶点 / 149,030 三角面精度！
"""
import base64
import gzip
import json
import os
import shutil
import struct

ROOT = r"E:\USERS\Desktop\MoveFit"
SRC_DIR = os.path.join(ROOT, "vendor-sources", "heatsy-body-model")
GLB_PATH = os.path.join(SRC_DIR, "model", "body_superficial.app5m.glb")
OUT_DIR = os.path.join(ROOT, "app", "static", "muscle3d")
os.makedirs(OUT_DIR, exist_ok=True)


def extract_accessor_bytes(gltf, bin_data, acc_idx):
    acc = gltf["accessors"][acc_idx]
    bv = gltf["bufferViews"][acc["bufferView"]]
    offset = bv.get("byteOffset", 0) + acc.get("byteOffset", 0)
    stride = bv.get("byteStride")
    comp_sizes = {5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4}
    type_counts = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4, "MAT4": 16}
    elem_size = comp_sizes[acc["componentType"]] * type_counts[acc["type"]]
    count = acc["count"]
    if not stride or stride == elem_size:
        return bin_data[offset : offset + count * elem_size], count
    out = bytearray(count * elem_size)
    for i in range(count):
        s = offset + i * stride
        out[i * elem_size : (i + 1) * elem_size] = bin_data[s : s + elem_size]
    return bytes(out), count


def main():
    raw = open(GLB_PATH, "rb").read()
    magic, version, length = struct.unpack("<4sII", raw[:12])
    assert magic == b"glTF" and version == 2
    c0_len, c0_type = struct.unpack("<I4s", raw[12:20])
    assert c0_type == b"JSON"
    gltf = json.loads(raw[20 : 20 + c0_len].decode("utf-8"))
    c1_off = 20 + c0_len
    c1_len, c1_type = struct.unpack("<I4s", raw[c1_off : c1_off + 8])
    assert c1_type == b"BIN\x00"
    bin_data = raw[c1_off + 8 : c1_off + 8 + c1_len]

    prim = gltf["meshes"][0]["primitives"][0]
    attrs = prim["attributes"]
    pos_b, v_count = extract_accessor_bytes(gltf, bin_data, attrs["POSITION"])
    norm_b, n_cnt = extract_accessor_bytes(gltf, bin_data, attrs["NORMAL"])
    fiber_b, f_cnt = extract_accessor_bytes(gltf, bin_data, attrs["_FIBER"])
    tendon_b, t_cnt = extract_accessor_bytes(gltf, bin_data, attrs["_TENDON"])
    part_b, p_cnt = extract_accessor_bytes(gltf, bin_data, attrs["_PART_ID"])
    idx_b, i_count = extract_accessor_bytes(gltf, bin_data, prim["indices"])
    assert v_count == n_cnt == f_cnt == t_cnt == p_cnt

    # 校验 _PART_ID 分布与网格范围
    pos_vals = struct.unpack(f"<{v_count * 3}h", pos_b)
    xs = pos_vals[0::3]
    ys = pos_vals[1::3]
    zs = pos_vals[2::3]
    scale = float(gltf.get("extras", {}).get("app_model", {}).get("position_unit_m", 0.0001))
    print(f"Vertices: {v_count}, Indices: {i_count} ({i_count // 3} tris), scale={scale}")
    print(f"Bounds (m): X[{min(xs)*scale:.3f}, {max(xs)*scale:.3f}] Y[{min(ys)*scale:.3f}, {max(ys)*scale:.3f}] Z[{min(zs)*scale:.3f}, {max(zs)*scale:.3f}]")
    print(f"Max _PART_ID: {max(part_b)}, non-zero verts: {sum(1 for x in part_b if x > 0)}")

    # 打包自定义二进制 MF3D v1：
    # Header 16B: magic 'MF3D' (4B) + vCount (u32) + iCount (u32) + scale (f32)
    # Body (4B 对齐，方便前端直接 TypedArray 零拷贝视图):
    #   indices: u32[iCount] (4B 对齐)
    #   pos:     i16[vCount * 3] (2B 对齐，先放 indices 保证 4B 对齐)
    #   norm:    i8[vCount * 3]
    #   fiber:   i8[vCount * 3]
    #   tendon:  u8[vCount]
    #   partId:  u8[vCount]
    header = struct.pack("<4sIIf", b"MF3D", v_count, i_count, scale)
    payload = header + idx_b + pos_b + norm_b + fiber_b + tendon_b + part_b
    gz = gzip.compress(payload, compresslevel=9)
    b64 = base64.b64encode(gz).decode("ascii")

    # 同时输出 .bin.gz（供支持 fetch 的 Web/PWA 极速流式读取）与 body_mesh.js（供 file:// 离线兜底）
    # 为避免双份占包体，统一只放 body_mesh.js（仅 ~1.6MB，三端 100% 通用且无 CORS 风险！）
    js_path = os.path.join(OUT_DIR, "body_mesh.js")
    with open(js_path, "w", encoding="utf-8") as f:
        f.write("// MoveFit 3D Muscle Mesh (derived from heatsy-body-model / Z-Anatomy / BodyParts3D, CC BY-SA 4.0)\n")
        f.write("window.__MOVEFIT_MESH_GZ_B64__ = \"")
        f.write(b64)
        f.write("\";\n")

    shutil.copyfile(os.path.join(SRC_DIR, "NOTICE.md"), os.path.join(OUT_DIR, "ATTRIBUTION.txt"))

    print(f"Raw payload: {len(payload)/1024/1024:.2f} MB")
    print(f"Gzip binary: {len(gz)/1024/1024:.2f} MB")
    print(f"JS bundle  : {os.path.getsize(js_path)/1024/1024:.2f} MB -> {js_path}")


if __name__ == "__main__":
    main()
