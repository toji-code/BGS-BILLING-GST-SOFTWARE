import ctypes
import ctypes.wintypes
import uiautomation as auto

user32 = ctypes.windll.user32
kernel32 = ctypes.windll.kernel32

DESKTOP_SWITCHDESKTOP = 0x0100
DESKTOP_READOBJECTS = 0x0001
DESKTOP_WRITEOBJECTS = 0x0080
DESKTOP_ENUMERATE = 0x0040
GENERIC_ALL = 0x10000000

h_def = user32.OpenDesktopW("default", 0, False, 0x01FF) # MAXIMUM_ALLOWED / all desktop rights
print("OpenDesktop default handle:", h_def)
if h_def:
    res = user32.SetThreadDesktop(h_def)
    print("SetThreadDesktop result:", res)
    if res:
        # Now check root control
        root = auto.GetRootControl()
        print("Root Control on default desktop:", root.Name)
        children = root.GetChildren()
        print(f"Total children: {len(children)}")
        for i, c in enumerate(children):
            print(f"[{i}] PID={c.ProcessId} Name={repr(c.Name[:50])} Class={c.ClassName}")
else:
    err = kernel32.GetLastError()
    print("OpenDesktop failed with error:", err)
