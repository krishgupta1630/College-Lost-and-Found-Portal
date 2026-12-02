import os
import socket
import sys
from pathlib import Path
import uvicorn

# Ensure the root directory is in sys.path
BASE_DIR = Path(__file__).resolve().parent
WORKSPACE_DIR = BASE_DIR.parent
if str(WORKSPACE_DIR) not in sys.path:
    sys.path.insert(0, str(WORKSPACE_DIR))


def get_lan_ips():
    ips = []
    try:
        hostname = socket.gethostname()
        for info in socket.getaddrinfo(hostname, None, socket.AF_INET):
            ip = info[4][0]
            if not ip.startswith("127.") and ip not in ips:
                ips.append(ip)
    except Exception:
        pass
    return ips


if __name__ == "__main__":
    port = int(os.getenv("PORT", 8000))
    host = os.getenv("HOST", "0.0.0.0")
    display_host = "127.0.0.1" if host == "0.0.0.0" else host
    lan_ips = get_lan_ips() if host == "0.0.0.0" else []

    print(f"=======================================================")
    print(f"  College Lost and Found Portal Server Starting")
    print(f"  Bind Address: {host}:{port}")
    print(f"  Local PC URL: http://{display_host}:{port}")
    for ip in lan_ips:
        print(f"  Mobile / LAN URL: http://{ip}:{port}")
    print(f"  API Docs: http://{display_host}:{port}/docs")
    print(f"  Default Admin: username='admin' | password='admin123'")
    print(f"=======================================================")
    uvicorn.run(
        "backend.app.main:app",
        host=host,
        port=port,
        reload=True,
        reload_dirs=[str(BASE_DIR), str(WORKSPACE_DIR / "frontend")],
    )
