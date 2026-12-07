import tempfile
import unittest
from pathlib import Path

import pandas as pd

from main import analyze_logins, create_demo_data


class AnalyzeLoginsTests(unittest.TestCase):
    def setUp(self) -> None:
        self.temp_dir = tempfile.TemporaryDirectory()
        self.temp_path = Path(self.temp_dir.name)
        self.input_path = self.temp_path / "events.csv"
        self.output_path = self.temp_path / "output"

    def tearDown(self) -> None:
        self.temp_dir.cleanup()

    def test_demo_creates_expected_alert_types(self) -> None:
        create_demo_data(self.input_path)

        alerts = analyze_logins(
            self.input_path,
            self.output_path,
            failure_threshold=5,
            window_minutes=10,
            ip_threshold=3,
        )

        self.assertEqual(
            set(alerts["tipo"]),
            {"muitas_falhas", "varios_ips", "horario_incomum"},
        )

    def test_failure_threshold_is_triggered_at_or_above_limit(self) -> None:
        pd.DataFrame(
            [
                ("2026-11-20 08:01:00", "ana", "203.0.113.10", "failed"),
                ("2026-11-20 08:02:00", "ana", "203.0.113.10", "failed"),
                ("2026-11-20 08:03:00", "ana", "203.0.113.10", "failed"),
                ("2026-11-20 08:04:00", "ana", "203.0.113.10", "failed"),
            ],
            columns=["timestamp", "username", "ip", "status"],
        ).to_csv(self.input_path, index=False)

        alerts = analyze_logins(
            self.input_path,
            self.output_path,
            failure_threshold=3,
            window_minutes=10,
            ip_threshold=5,
        )

        burst_alerts = alerts[alerts["tipo"] == "muitas_falhas"]
        self.assertEqual(len(burst_alerts), 1)
        self.assertEqual(int(burst_alerts.iloc[0]["quantidade"]), 3)

    def test_missing_required_columns_raise_clear_error(self) -> None:
        pd.DataFrame(
            [{"timestamp": "2026-11-20 08:01:00", "username": "ana"}]
        ).to_csv(self.input_path, index=False)

        with self.assertRaisesRegex(ValueError, "Colunas ausentes"):
            analyze_logins(
                self.input_path,
                self.output_path,
                failure_threshold=5,
                window_minutes=10,
                ip_threshold=3,
            )

    def test_non_positive_limits_are_rejected(self) -> None:
        create_demo_data(self.input_path)

        with self.assertRaisesRegex(ValueError, "limite de falhas"):
            analyze_logins(
                self.input_path,
                self.output_path,
                failure_threshold=0,
                window_minutes=10,
                ip_threshold=3,
            )


if __name__ == "__main__":
    unittest.main()
