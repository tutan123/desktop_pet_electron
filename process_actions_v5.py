#!/usr/bin/env python3
"""优化版v5：中心矩形初始化 GrabCut，简单可靠"""
import os
import cv2
import numpy as np
from PIL import Image

WORKSPACE = "/home/user/.super_doubao/super-doubao-runtime/workspace"
FRAME_STEP = 3
FRAME_SIZE = 256

ACTIONS = [
    {"name": "jump", "dir": "action1_raw", "desc": "跳跃"},
    {"name": "happy", "dir": "action2_raw", "desc": "开心/歪头"},
    {"name": "float", "dir": "action3_raw", "desc": "漂浮"},
    {"name": "puff", "dir": "action4_raw", "desc": "膨胀"},
]

def remove_background(img_bgr):
    """中心矩形 + GrabCut + 精细后处理"""
    h, w = img_bgr.shape[:2]
    
    # 1. 用中心矩形初始化（小猫在画面中心，占约 60% 宽度）
    # 矩形内 = 可能前景，矩形外 = 确定背景
    rect = (
        int(w * 0.15),   # left
        int(h * 0.05),   # top
        int(w * 0.7),    # width
        int(h * 0.9)     # height
    )
    
    mask = np.zeros((h, w), np.uint8)
    bgd_model = np.zeros((1, 65), np.float64)
    fgd_model = np.zeros((1, 65), np.float64)
    
    try:
        cv2.grabCut(img_bgr, mask, rect, bgd_model, fgd_model, 8, cv2.GC_INIT_WITH_RECT)
    except Exception as e:
        print(f"  GrabCut rect failed: {e}")
        # 失败则返回全透明
        return np.zeros((h, w), np.uint8)
    
    # 2. 生成二值 mask
    fg_mask = np.where((mask == cv2.GC_FGD) | (mask == cv2.GC_PR_FGD), 255, 0).astype(np.uint8)
    
    # 3. 检查前景是否合理（如果太小，说明 GrabCut 出错了）
    fg_ratio = np.sum(fg_mask > 0) / (h * w)
    if fg_ratio < 0.05:
        # 前景太小，可能 GrabCut 失败了，用颜色阈值兜底
        lab = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2LAB)
        corners = [(5, 5), (5, w-5), (h-5, 5), (h-5, w-5)]
        bg_colors = [lab[y, x] for x, y in corners]
        bg_mean = np.mean(bg_colors, axis=0)
        diff = np.sqrt(np.sum((lab.astype(np.float32) - bg_mean.astype(np.float32)) ** 2, axis=2))
        fg_mask = (diff > 10).astype(np.uint8) * 255
    
    # 4. 形态学处理：闭运算连接断开的脚和爪子
    kernel_close = np.ones((5, 5), np.uint8)
    kernel_open = np.ones((2, 2), np.uint8)
    
    fg_mask = cv2.morphologyEx(fg_mask, cv2.MORPH_CLOSE, kernel_close, iterations=3)
    fg_mask = cv2.morphologyEx(fg_mask, cv2.MORPH_OPEN, kernel_open, iterations=1)
    
    # 5. 最大连通区域（只保留小猫）
    num_labels, labels, stats, _ = cv2.connectedComponentsWithStats(fg_mask, connectivity=8)
    if num_labels > 1:
        largest_label = 1 + np.argmax(stats[1:, cv2.CC_STAT_AREA])
        clean_mask = np.where(labels == largest_label, 255, 0).astype(np.uint8)
    else:
        clean_mask = fg_mask
    
    # 6. 填充内部孔洞
    contours, _ = cv2.findContours(clean_mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    if contours:
        filled_mask = np.zeros((h, w), np.uint8)
        cv2.drawContours(filled_mask, contours, -1, 255, -1)
        clean_mask = filled_mask
    
    # 7. 边缘羽化
    clean_mask = cv2.GaussianBlur(clean_mask, (3, 3), 0.5)
    
    return clean_mask

def process_action(action):
    name = action["name"]
    src_dir = os.path.join(WORKSPACE, action["dir"])
    out_dir = os.path.join(WORKSPACE, f"action_{name}_nobg")
    os.makedirs(out_dir, exist_ok=True)
    
    frames = sorted([f for f in os.listdir(src_dir) if f.endswith(".png")])
    print(f"\n处理 {action['desc']}({name}): 共 {len(frames)} 帧")
    
    selected_frames = frames[::FRAME_STEP]
    print(f"  选择 {len(selected_frames)} 帧")
    
    processed = []
    for i, frame_file in enumerate(selected_frames):
        src_path = os.path.join(src_dir, frame_file)
        
        img_bgr = cv2.imread(src_path, cv2.IMREAD_COLOR)
        if img_bgr is None:
            continue
        
        mask = remove_background(img_bgr)
        
        # 跳过几乎全透明的帧
        if np.mean(mask) < 10:
            continue
        
        img_rgba = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2BGRA)
        img_rgba[:, :, 3] = mask
        
        out_path = os.path.join(out_dir, f"frame_{i:03d}.png")
        cv2.imwrite(out_path, img_rgba)
        
        pil_img = Image.fromarray(cv2.cvtColor(img_rgba, cv2.COLOR_BGRA2RGBA))
        processed.append(pil_img)
        
        if (i + 1) % 10 == 0:
            print(f"  已处理 {i+1}/{len(selected_frames)} 帧")
    
    # 生成精灵图
    num_frames = len(processed)
    cols = 8
    rows = (num_frames + cols - 1) // cols
    sprite_w = cols * FRAME_SIZE
    sprite_h = rows * FRAME_SIZE
    
    sprite = Image.new("RGBA", (sprite_w, sprite_h), (0, 0, 0, 0))
    for i, frame in enumerate(processed):
        col = i % cols
        row = i // cols
        sprite.paste(frame, (col * FRAME_SIZE, row * FRAME_SIZE))
    
    sprite_path = os.path.join(WORKSPACE, f"sprite_{name}.webp")
    sprite.save(sprite_path, "WEBP", quality=92)
    print(f"  精灵图: {sprite_path}")
    print(f"  {num_frames}帧, {cols}x{rows}")
    
    return num_frames, cols, rows

if __name__ == "__main__":
    results = {}
    for action in ACTIONS:
        num_frames, cols, rows = process_action(action)
        results[action["name"]] = {"frames": num_frames, "cols": cols, "rows": rows}
    
    print("\n" + "="*50)
    print("完成！")
    for name, info in results.items():
        print(f"  {name}: {info['frames']}帧, {info['cols']}x{info['rows']}")
