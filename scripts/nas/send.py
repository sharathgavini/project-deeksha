# Sends one bundle to the NAS from a Mac, as send.ps1 does from Windows.
#   python3 send.py ADDRESS PORT FILE SHA256
import hashlib, os, socket, sys, time

address, port, name, expected = sys.argv[1:5]
path = os.path.join(os.path.dirname(os.path.abspath(__file__)), name)
try:
    print("Checking the file ...")
    digest = hashlib.sha256()
    with open(path, "rb") as file:
        for part in iter(lambda: file.read(1 << 20), b""):
            digest.update(part)
    if digest.hexdigest() != expected:
        raise OSError("The file on this Mac is damaged. Nothing was sent.")
    print(f"Looking for the NAS at {address}:{port} ...", flush=True)
    end = time.time() + 180
    while True:
        try:
            nas = socket.create_connection((address, int(port)), 5)
            break
        except OSError:
            if time.time() > end:
                raise OSError(
                    "The NAS is not waiting. Paste the command there first. If it is "
                    "waiting, allow Terminal under System Settings, Privacy & Security, "
                    "Local Network."
                )
            time.sleep(1)
    print("Sending ...", flush=True)
    nas.settimeout(120)
    with open(path, "rb") as file:
        nas.sendfile(file)
    # Says that this is all of it, and waits for the checksum of the NAS.
    nas.shutdown(socket.SHUT_WR)
    if nas.recv(1) != b"O":
        raise OSError("It arrived damaged. The old version is still running. Start again.")
    print("SENT. Now read the last line in the TrueNAS shell: DONE or FAILED.")
except OSError as error:
    sys.exit(f"NOT SENT. {error}")
