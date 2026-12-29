"""Preview or install the Garmin sync schedule from the TrueNAS shell."""
import argparse
import json
from pathlib import Path
import subprocess
import sys

JOB = Path("/mnt/scg_pool_1/apps/deeksha/garmin-job")
COMMAND = f"bash {JOB}/garmin.sh sync"


def schedule_action(jobs):
    matches = [j for j in jobs if "garmin.sh" in j["command"].lower()
               or "deeksha garmin" in (j.get("description") or "").lower()]
    if not matches:
        return "create"
    if len(matches) == 1 and matches[0]["command"] == COMMAND and matches[0]["enabled"]:
        return "existing"
    raise ValueError("Existing or disabled Garmin import found. Inspect Cron Jobs first.")


def call(method, *args):
    result = subprocess.run(["midclt", "call", method, *args], check=True,
                            capture_output=True, text=True)
    return json.loads(result.stdout)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--apply", action="store_true")
    args = parser.parse_args()
    if not (JOB / "garmin.sh").is_file() or not (JOB / "owner").is_file():
        raise ValueError("Install and bind the importer first.")
    # Lock the directory across inspection and create so concurrent runs agree.
    import fcntl
    import os
    directory = os.open(JOB, os.O_RDONLY)
    try:
        fcntl.flock(directory, fcntl.LOCK_EX)
        if schedule_action(call("cronjob.query")) == "existing":
            print("Existing enabled sync job retained with its current schedule.")
            return
        print("Schedule Garmin sync at 06:15, 13:15 and 21:15 in NAS local time.")
        if args.apply:
            subprocess.run(["bash", str(JOB / "garmin.sh"), "check"], check=True)
            call("cronjob.create", json.dumps({
                "user": "root", "command": COMMAND, "description": "Deeksha Garmin sync",
                "schedule": {"minute": "15", "hour": "6,13,21", "dom": "*",
                             "month": "*", "dow": "*"}, "enabled": True,
                "stdout": True, "stderr": False,
            }))
            if schedule_action(call("cronjob.query")) != "existing":
                raise ValueError("Could not confirm the saved schedule. Inspect Cron Jobs.")
            print("Scheduled. Check the next run using garmin-status.sh.")
        else:
            print("Preview only. Pass --apply to create the job.")
    finally:
        os.close(directory)


if __name__ == "__main__":
    try:
        main()
    except (ValueError, OSError, subprocess.CalledProcessError) as error:
        sys.exit(str(error))
