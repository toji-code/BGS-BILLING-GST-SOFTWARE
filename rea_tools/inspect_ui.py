import os
import sys
import subprocess
import ctypes
import ctypes.wintypes
import uiautomation as auto
import mss
from PIL import Image

os.makedirs(r'rea_tools\screenshots', exist_ok=True)

# 1. Find Vyapar window handles
user32 = ctypes.windll.user32
vyapar_windows = []

def enum_windows_proc(hwnd, lParam):
    pid = ctypes.wintypes.DWORD()
    user32.GetWindowThreadProcessId(hwnd, ctypes.byref(pid))
    length = user32.GetWindowTextLengthW(hwnd)
    title = ""
    if length > 0:
        buff = ctypes.create_unicode_buffer(length + 1)
        user32.GetWindowTextW(hwnd, buff, length + 1)
        title = buff.value
    
    class_buff = ctypes.create_unicode_buffer(256)
    user32.GetClassNameW(hwnd, class_buff, 256)
    class_name = class_buff.value
    
    is_visible = user32.IsWindowVisible(hwnd)
    
    # Check if process is Vyapar
    # We can inspect if class is Chrome_WidgetWin_1 or if title has Vyapar or if PID matches Vyapar
    vyapar_windows.append({
        "hwnd": hwnd,
        "pid": pid.value,
        "title": title,
        "class_name": class_name,
        "visible": bool(is_visible)
    })
    return True

EnumWindowsProc = ctypes.WINFUNCTYPE(ctypes.c_bool, ctypes.wintypes.HWND, ctypes.wintypes.LPARAM)
user32.EnumWindows(EnumWindowsProc(enum_windows_proc), 0)

# Get Vyapar PIDs
res = subprocess.run(["powershell", "-Command", "(Get-Process -Name VyaparApp).Id"], capture_output=True, text=True)
vyapar_pids = set(int(line.strip()) for line in res.stdout.strip().splitlines() if line.strip().isdigit())
print(f"Vyapar PIDs: {vyapar_pids}")

target_hwnds = [w for w in vyapar_windows if w["pid"] in vyapar_pids and w["visible"]]
print(f"Found {len(target_hwnds)} visible Vyapar windows:")
for w in target_hwnds:
    print(f"  HWND: {w['hwnd']}, Class: {w['class_name']}, Title: '{w['title']}'")

# Take desktop screenshot
with mss.mss() as sct:
    desktop_shot = sct.shot(output=r'rea_tools\screenshots\desktop_overview.png')
    print(f"Desktop screenshot saved to {desktop_shot}")

# Now inspect UI Automation tree for the main Vyapar window
for w in target_hwnds:
    if w["class_name"] == "Chrome_WidgetWin_1":
        print(f"\nInspecting UI Automation for HWND {w['hwnd']}...")
        control = auto.ControlFromHandle(w["hwnd"])
        if control:
            print(f"Control Name: '{control.Name}', ControlType: {control.ControlTypeName}")
            rect = control.BoundingRectangle
            print(f"Bounding Rectangle: ({rect.left}, {rect.top}, {rect.right}, {rect.bottom})")
            
            # Capture specific window screenshot
            if rect.width() > 100 and rect.height() > 100:
                with mss.mss() as sct:
                    monitor = {"top": rect.top, "left": rect.left, "width": rect.width(), "height": rect.height()}
                    img = sct.grab(monitor)
                    out_path = rf'rea_tools\screenshots\vyapar_window_{w["hwnd"]}.png'
                    mss.tools.to_png(img.rgb, img.size, output=out_path)
                    print(f"Window screenshot saved to {out_path}")
            
            # Dump UI hierarchy (first 3 levels)
            def dump_ctrl(c, depth=0, max_depth=3):
                if depth > max_depth:
                    return
                indent = "  " * depth
                name = c.Name.replace('\n', ' ').strip() if c.Name else ""
                auto_id = c.AutomationId if c.AutomationId else ""
                ctrl_type = c.ControlTypeName
                if name or auto_id or depth < 2:
                    print(f"{indent}[{ctrl_type}] Name='{name}' AutoId='{auto_id}'")
                for child in c.GetChildren():
                    dump_ctrl(child, depth + 1, max_depth)
            
            print("\nUI Controls Tree sample:")
            dump_ctrl(control, 0, 3)
