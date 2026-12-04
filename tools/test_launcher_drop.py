"""Drop files on the launcher's window the way a player does, and check what the launcher does.

A player drags a disc image from Explorer onto the launcher. The page takes the drop and sends the file
to the program, which reads its path (launcher/host/launcher.cpp, DroppedFilePath) and prepares the
disc; any other file gets the "That is not a disc image" line. Left to WebView2, a dropped .iso used
to open Edge's download window instead (as reported for Trauma Center's launcher, which works the same).

This starts Launcher.exe with WebView2's DevTools port open (WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS,
which the launcher passes on to WebView2), and through it drops two files on the
middle of the window with Input.dispatchDragEvent, which goes through the same drag and drop as the
mouse: a text file, which must bring the "not a disc" line, and a made-up .iso, which must start a
preparation (it then fails, as the image is not a real disc, and that is expected). The page must stay
the launcher's page all along. It runs on the x64 package workflow, on Windows with WebView2.

Usage:
    python tools/test_launcher_drop.py <package folder>

The package folder needs Launcher.exe, Launcher\\ and what play.ps1 reads before it extracts a disc
(play.ps1, BuildWorkspace\\NativeBuildFlags.ps1, Toolkit\\nodtool.exe). Run it on a copy: it leaves
UserData behind.

----

Suelta archivos sobre la ventana del launcher como lo hace un jugador y revisa qué hace: un archivo de
texto debe dar el aviso de que no es un disco, y un .iso inventado debe empezar a prepararse. Abre
el puerto de DevTools de WebView2 y suelta los archivos con Input.dispatchDragEvent, que pasa por el
mismo arrastrar y soltar que el mouse.
"""

from __future__ import annotations

import json
import os
import subprocess
import sys
import tempfile
import time
import urllib.request
from pathlib import Path

import websocket  # websocket-client

PORT = 9333
PAGE_WAIT_S = 90
ANSWER_WAIT_S = 60


class DevTools:
    """One page's DevTools connection: commands out, their answers back."""

    def __init__(self, url: str):
        self.socket = websocket.create_connection(url, timeout=30)
        self.next_id = 0

    def send(self, method: str, params: dict | None = None) -> dict:
        self.next_id += 1
        self.socket.send(json.dumps({"id": self.next_id, "method": method, "params": params or {}}))
        while True:
            message = json.loads(self.socket.recv())
            if message.get("id") == self.next_id:
                if "error" in message:
                    raise RuntimeError(f"{method}: {message['error']}")
                return message.get("result", {})

    def evaluate(self, expression: str):
        result = self.send("Runtime.evaluate", {"expression": expression, "returnByValue": True})
        if "exceptionDetails" in result:
            raise RuntimeError(f"{expression}: {result['exceptionDetails']}")
        return result["result"].get("value")


def page_url() -> str:
    """The launcher page's DevTools address, once WebView2 has opened it."""
    deadline = time.time() + PAGE_WAIT_S
    while time.time() < deadline:
        try:
            with urllib.request.urlopen(f"http://127.0.0.1:{PORT}/json", timeout=5) as answer:
                for target in json.load(answer):
                    if target.get("type") == "page" and target.get("url", "").endswith("index.html"):
                        return target["webSocketDebuggerUrl"]
        except OSError:
            pass
        time.sleep(1)
    raise RuntimeError(f"the launcher's page did not show on DevTools port {PORT}")


def drop(tools: DevTools, path: Path) -> None:
    """Drags the file in over the middle of the window and drops it there."""
    width, height = tools.evaluate("[innerWidth, innerHeight]")
    data = {"items": [], "files": [str(path)], "dragOperationsMask": 1}
    for kind in ("dragEnter", "dragOver", "drop"):
        tools.send("Input.dispatchDragEvent", {"type": kind, "x": width / 2, "y": height / 2, "data": data})


def wait_for(tools: DevTools, test: str, what: str) -> list:
    """Waits until one of the messages the page got from the program passes `test` (JavaScript, `m`)."""
    deadline = time.time() + ANSWER_WAIT_S
    while time.time() < deadline:
        found = tools.evaluate(f"window.__seen.filter(m => {test})")
        if found:
            return found
        time.sleep(0.5)
    raise RuntimeError(f"no {what} came; the page got: {tools.evaluate('window.__seen')}")


def main(argv: list[str]) -> int:
    if len(argv) != 2:
        print(__doc__.split("----")[0], file=sys.stderr)
        return 2
    package = Path(argv[1]).resolve()
    work = Path(tempfile.mkdtemp(prefix="drop-test-"))
    text = work / "not-a-disc.txt"
    text.write_text("not a disc\n", encoding="ascii")
    image = work / "Other game.iso"
    image.write_bytes(b"RMCP01" + bytes(0x8000))

    environment = dict(os.environ)
    environment["WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS"] = f"--remote-debugging-port={PORT}"
    launcher = subprocess.Popen([str(package / "Launcher.exe")], cwd=package, env=environment)
    try:
        tools = DevTools(page_url())
        deadline = time.time() + PAGE_WAIT_S
        while not tools.evaluate("document.readyState === 'complete' && typeof state === 'object'"):
            if time.time() > deadline:
                raise RuntimeError("the launcher's page did not finish loading")
            time.sleep(0.5)
        page = tools.evaluate("location.href")
        tools.evaluate("window.__seen = []; window.chrome.webview.addEventListener('message', "
                       "e => window.__seen.push(e.data)); true")

        drop(tools, text)
        wait_for(tools, "m.type === 'toast' && m.key === 'notADisc'", "\"not a disc\" line for the text file")
        print("A dropped text file: the launcher says it is not a disc")

        drop(tools, image)
        started = wait_for(tools, "m.type === 'progress' || m.type === 'finished'",
                           "preparation for the dropped .iso")
        print(f"A dropped .iso: the launcher prepares it ({json.dumps(started[0])})")
        finished = wait_for(tools, "m.type === 'finished'", "end of that preparation")
        print(f"  and the made-up image stops there, as it should: {json.dumps(finished[0])}")

        if tools.evaluate("location.href") != page:
            raise RuntimeError(f"the page went to {tools.evaluate('location.href')}")
        print("The launcher's page stayed where it was: nothing was opened or downloaded")
        return 0
    except Exception as error:  # noqa: BLE001 - every failure is the test's answer
        print(f"Dropping a disc on the launcher failed: {error}", file=sys.stderr)
        # What there is to see: whether the launcher still runs, whether WebView2 started its
        # processes, and what listens on the port.
        print(f"  Launcher.exe {'exited with ' + str(launcher.poll()) if launcher.poll() is not None else 'still runs'}",
              file=sys.stderr)
        for command in (["tasklist", "/FI", "IMAGENAME eq msedgewebview2.exe"], ["netstat", "-ano", "-p", "TCP"]):
            output = subprocess.run(command, capture_output=True, text=True).stdout
            lines = [line for line in output.splitlines() if "msedgewebview2" in line or f":{PORT}" in line]
            print(f"  {' '.join(command[:1])}: " + ("; ".join(lines) if lines else "nothing"), file=sys.stderr)
        return 1
    finally:
        subprocess.run(["taskkill", "/PID", str(launcher.pid), "/T", "/F"], capture_output=True)


if __name__ == "__main__":
    sys.exit(main(sys.argv))
