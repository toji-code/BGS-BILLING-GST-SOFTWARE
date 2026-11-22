import uiautomation as auto
import subprocess

print('Root Control Name:', repr(auto.GetRootControl().Name))

# Get all children under root desktop
children = auto.GetRootControl().GetChildren()
print(f"Total top-level desktop windows: {len(children)}")

res = subprocess.run(["powershell", "-Command", "(Get-Process -Name VyaparApp).Id"], capture_output=True, text=True)
vyapar_pids = set(int(l.strip()) for l in res.stdout.strip().splitlines() if l.strip().isdigit())
print(f"Vyapar PIDs from Get-Process: {vyapar_pids}")

for i, child in enumerate(children):
    name = child.Name
    cls = child.ClassName
    pid = child.ProcessId
    rect = child.BoundingRectangle
    if pid in vyapar_pids or "vyapar" in name.lower() or "vyapar" in cls.lower():
        print(f"MATCH: PID={pid}, Name={repr(name)}, Class={cls}, Rect={rect}")
    elif i < 15:
        print(f"Window {i}: PID={pid}, Name={repr(name[:40]) if name else ''}, Class={cls}")
