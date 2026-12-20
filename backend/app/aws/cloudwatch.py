from collections import defaultdict
from datetime import datetime, timezone
import logging
from threading import Lock

import boto3

log = logging.getLogger("moviemagic.cloudwatch")


class CloudWatchMonitoringService:
    """Tracks API telemetry and publishes CloudWatch Logs and Metrics."""

    def __init__(self, config: dict):
        self.enabled = bool(config.get("AWS_CLOUDWATCH_ENABLED", False))
        self.region = config.get("AWS_REGION", "ap-south-1")
        self.namespace = config.get(
            "CLOUDWATCH_NAMESPACE",
            "MovieMagic/Backend",
        )
        self.log_group = config.get(
            "CLOUDWATCH_LOG_GROUP",
            "/moviemagic/backend",
        )
        self.log_stream = config.get(
            "CLOUDWATCH_LOG_STREAM",
            "flask-api",
        )

        self._lock = Lock()
        self._counters: dict[str, int] = defaultdict(int)
        self._total_requests = 0
        self._total_latency_ms = 0

        self._cw_client = None
        self._logs_client = None

        if self.enabled:
            try:
                self._cw_client = boto3.client(
                    "cloudwatch",
                    region_name=self.region,
                )
                self._logs_client = boto3.client(
                    "logs",
                    region_name=self.region,
                )
            except Exception as ex:
                log.warning(
                    "CloudWatch clients could not initialize: %s",
                    ex,
                )

    def increment_metric(self, name: str, delta: int = 1) -> None:
        """Update a local counter and publish it to CloudWatch."""

        with self._lock:
            self._counters[name] += delta

        if self.enabled and self._cw_client:
            try:
                self._cw_client.put_metric_data(
                    Namespace=self.namespace,
                    MetricData=[
                        {
                            "MetricName": name,
                            "Value": float(delta),
                            "Unit": "Count",
                            "Timestamp": datetime.now(timezone.utc),
                        }
                    ],
                )
            except Exception as ex:
                log.debug(
                    "CloudWatch metric publishing skipped: %s",
                    ex,
                )

    def record_request(
        self,
        method: str,
        path: str,
        status: int,
        duration_ms: int,
    ) -> None:
        """Record API request information and publish monitoring data."""

        duration_ms = max(0, duration_ms)

        with self._lock:
            self._total_requests += 1
            self._total_latency_ms += duration_ms

        # Publish total API requests.
        self.increment_metric("api.requests")

        # Publish API errors.
        if status >= 500:
            self.increment_metric("api.errors.5xx")
        elif status >= 400:
            self.increment_metric("api.errors.4xx")

        # Publish API response latency.
        if self.enabled and self._cw_client:
            try:
                self._cw_client.put_metric_data(
                    Namespace=self.namespace,
                    MetricData=[
                        {
                            "MetricName": "api.latency",
                            "Value": float(duration_ms),
                            "Unit": "Milliseconds",
                            "Timestamp": datetime.now(timezone.utc),
                        }
                    ],
                )
            except Exception as ex:
                log.debug(
                    "CloudWatch latency publishing skipped: %s",
                    ex,
                )

        # Never log Authorization tokens, passwords, or secrets.
        log.info(
            "API %s %s status=%d durationMs=%d",
            method,
            path,
            status,
            duration_ms,
        )

        # Publish API request logs.
        if self.enabled and self._logs_client:
            try:
                self._logs_client.put_log_events(
                    logGroupName=self.log_group,
                    logStreamName=self.log_stream,
                    logEvents=[
                        {
                            "timestamp": int(
                                datetime.now(timezone.utc).timestamp() * 1000
                            ),
                            "message": (
                                f"API {method} {path} "
                                f"status={status} durationMs={duration_ms}"
                            ),
                        }
                    ],
                )
            except Exception as ex:
                log.debug(
                    "CloudWatch log publishing skipped: %s",
                    ex,
                )

    def get_snapshot(self) -> dict:
        """Return the current in-memory monitoring snapshot."""

        with self._lock:
            avg = (
                round(
                    self._total_latency_ms / self._total_requests
                )
                if self._total_requests > 0
                else 0
            )

            return {
                "cloudWatchEnabled": self.enabled,
                "totalRequests": self._total_requests,
                "avgLatencyMs": avg,
                "counters": dict(self._counters),
            }
