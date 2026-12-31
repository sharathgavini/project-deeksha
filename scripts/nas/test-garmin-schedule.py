"""Synthetic checks for the TrueNAS cron installer."""
import runpy
import unittest
from pathlib import Path

module = runpy.run_path(str(Path(__file__).with_name("garmin-schedule.py")))
decide = module["schedule_action"]
command = module["COMMAND"]


class ScheduleTests(unittest.TestCase):
    def test_empty_and_unrelated(self):
        self.assertEqual(decide([{"command": "backup", "enabled": True}]), "create")

    def test_existing_and_disabled(self):
        job = {"command": command, "enabled": True}
        self.assertEqual(decide([job]), "existing")
        for jobs in [[dict(job, enabled=False)], [job, job],
                     [dict(job, command="cd /app && bash garmin-job/garmin.sh sync")]]:
            with self.assertRaises(ValueError):
                decide(jobs)


if __name__ == "__main__":
    unittest.main()
