import ctypes
import ctypes.wintypes

user32 = ctypes.windll.user32
kernel32 = ctypes.windll.kernel32

h_winsta = user32.GetProcessWindowStation()
buf = ctypes.create_unicode_buffer(256)
user32.GetUserObjectInformationW(h_winsta, 2, buf, 512, None) # UOI_NAME = 2
print("Window Station:", buf.value)

h_desk = user32.GetThreadDesktop(kernel32.GetCurrentThreadId())
buf2 = ctypes.create_unicode_buffer(256)
user32.GetUserObjectInformationW(h_desk, 2, buf2, 512, None)
print("Desktop:", buf2.value)
