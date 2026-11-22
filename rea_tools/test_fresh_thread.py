import ctypes
import ctypes.wintypes
import threading

user32 = ctypes.windll.user32
kernel32 = ctypes.windll.kernel32

def worker():
    h_def = user32.OpenDesktopW("default", 0, False, 0x01FF)
    print("OpenDesktop in worker thread:", h_def)
    if h_def:
        res = user32.SetThreadDesktop(h_def)
        print("SetThreadDesktop in worker thread:", res)
        if not res:
            print("SetThreadDesktop error:", kernel32.GetLastError())
        else:
            # Enumerate windows on default desktop
            windows = []
            def enum_proc(hwnd, lParam):
                length = user32.GetWindowTextLengthW(hwnd)
                buff = ctypes.create_unicode_buffer(length + 1)
                user32.GetWindowTextW(hwnd, buff, length + 1)
                pid = ctypes.wintypes.DWORD()
                user32.GetWindowThreadProcessId(hwnd, ctypes.byref(pid))
                class_buff = ctypes.create_unicode_buffer(256)
                user32.GetClassNameW(hwnd, class_buff, 256)
                windows.append((pid.value, hwnd, buff.value, class_buff.value))
                return True
            EnumWindowsProc = ctypes.WINFUNCTYPE(ctypes.c_bool, ctypes.wintypes.HWND, ctypes.wintypes.LPARAM)
            user32.EnumDesktopWindows(h_def, EnumWindowsProc(enum_proc), 0)
            print(f"Windows found on default desktop: {len(windows)}")
            for pid, hwnd, title, cls in windows:
                if title or "vyapar" in cls.lower() or "chrome" in cls.lower():
                    print(f"PID: {pid} | HWND: {hwnd} | Class: {cls} | Title: {repr(title)}")

t = threading.Thread(target=worker)
t.start()
t.join()
