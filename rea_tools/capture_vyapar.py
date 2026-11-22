import ctypes
import ctypes.wintypes
import threading
from PIL import Image

user32 = ctypes.windll.user32
gdi32 = ctypes.windll.gdi32

def inspect_vyapar():
    h_def = user32.OpenDesktopW("default", 0, False, 0x01FF)
    user32.SetThreadDesktop(h_def)
    
    # Get Vyapar windows
    vyapar_pids = [11012, 5864, 7404, 21240, 9752]
    
    windows = []
    def enum_proc(hwnd, lParam):
        pid = ctypes.wintypes.DWORD()
        user32.GetWindowThreadProcessId(hwnd, ctypes.byref(pid))
        if pid.value in vyapar_pids:
            rect = ctypes.wintypes.RECT()
            user32.GetWindowRect(hwnd, ctypes.byref(rect))
            is_vis = user32.IsWindowVisible(hwnd)
            length = user32.GetWindowTextLengthW(hwnd)
            buff = ctypes.create_unicode_buffer(length + 1)
            user32.GetWindowTextW(hwnd, buff, length + 1)
            class_buff = ctypes.create_unicode_buffer(256)
            user32.GetClassNameW(hwnd, class_buff, 256)
            windows.append({
                "hwnd": hwnd,
                "pid": pid.value,
                "title": buff.value,
                "class": class_buff.value,
                "visible": is_vis,
                "rect": (rect.left, rect.top, rect.right, rect.bottom),
                "width": rect.right - rect.left,
                "height": rect.bottom - rect.top
            })
        return True
    
    EnumWindowsProc = ctypes.WINFUNCTYPE(ctypes.c_bool, ctypes.wintypes.HWND, ctypes.wintypes.LPARAM)
    user32.EnumDesktopWindows(h_def, EnumWindowsProc(enum_proc), 0)
    
    print(f"Total Vyapar windows found: {len(windows)}")
    for w in windows:
        print(f"HWND: {w['hwnd']:<8} | PID: {w['pid']} | Vis: {w['visible']} | Size: {w['width']}x{w['height']} | Class: {w['class']:<20} | Title: '{w['title']}'")
        
    # Let's take a screenshot of each visible window with non-zero size, using PrintWindow or BitBlt
    for w in windows:
        if w['width'] > 200 and w['height'] > 200:
            hwnd = w['hwnd']
            width = w['width']
            height = w['height']
            
            # Use PrintWindow
            hdc_screen = user32.GetDC(hwnd)
            hdc_mem = gdi32.CreateCompatibleDC(hdc_screen)
            hbmp = gdi32.CreateCompatibleBitmap(hdc_screen, width, height)
            gdi32.SelectObject(hdc_mem, hbmp)
            
            # PW_RENDERFULLCONTENT = 2
            printed = user32.PrintWindow(hwnd, hdc_mem, 2)
            print(f"PrintWindow for HWND {hwnd}: {printed}")
            
            # Get bitmap data
            bmpinfo = ctypes.wintypes.BITMAPINFO() if hasattr(ctypes.wintypes, 'BITMAPINFO') else None
            # Or use PIL / gdi to save
            import io
            # We can use win32ui or PIL from memory
            from PIL import ImageWin
            # Direct DIB
            class BITMAPINFOHEADER(ctypes.Structure):
                _fields_ = [
                    ('biSize', ctypes.wintypes.DWORD),
                    ('biWidth', ctypes.wintypes.LONG),
                    ('biHeight', ctypes.wintypes.LONG),
                    ('biPlanes', ctypes.wintypes.WORD),
                    ('biBitCount', ctypes.wintypes.WORD),
                    ('biCompression', ctypes.wintypes.DWORD),
                    ('biSizeImage', ctypes.wintypes.DWORD),
                    ('biXPelsPerMeter', ctypes.wintypes.LONG),
                    ('biYPelsPerMeter', ctypes.wintypes.LONG),
                    ('biClrUsed', ctypes.wintypes.DWORD),
                    ('biClrImportant', ctypes.wintypes.DWORD)
                ]
            
            bih = BITMAPINFOHEADER()
            bih.biSize = ctypes.sizeof(BITMAPINFOHEADER)
            bih.biWidth = width
            bih.biHeight = -height  # top-down
            bih.biPlanes = 1
            bih.biBitCount = 32
            bih.biCompression = 0 # BI_RGB
            
            buf = ctypes.create_string_buffer(width * height * 4)
            gdi32.GetDIBits(hdc_mem, hbmp, 0, height, buf, ctypes.byref(bih), 0)
            
            img = Image.frombuffer('RGBA', (width, height), buf, 'raw', 'BGRA', 0, 1)
            img_path = rf"rea_tools\screenshots\vyapar_{hwnd}.png"
            img.save(img_path)
            print(f"Saved window capture to {img_path}")
            
            # Cleanup
            gdi32.DeleteObject(hbmp)
            gdi32.DeleteDC(hdc_mem)
            user32.ReleaseDC(hwnd, hdc_screen)

t = threading.Thread(target=inspect_vyapar)
t.start()
t.join()
