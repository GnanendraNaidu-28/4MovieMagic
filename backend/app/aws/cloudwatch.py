from collections import defaultdict
from datetime import datetime, timezone
import logging
from threading import Lock
import boto3

log = logging.getLogger("moviemagic.cloudwatch")


class CloudWatchMonitoringService:
    """Tracks local API telemetry & emits CloudWatch Logs/Metrics via Boto3 when enabled."""

    def __init__(self, config: dict):
        self.enabled = bool(config.get("AWS_CLOUDWATCH_ENABLED", False))
        self.region = config.get("AWS_REGION", "ap-south-1")
        self.namespace = config.get("CLOUDWATCH_NAMESPACE", "MovieMagic/Backend")
        self.log_group = config.get("CLOUDWATCH_LOG_GROUP", "/moviemagic/backend")
        self.log_stream = config.get("CLOUDWATCH_LOG_STREAM", "flask-api")

        self._lock = Lock()
        self._counters: dict[str, int] = defaultdict(int)
        self._total_requests = 0
        self._total_latency_ms = 0

        self._cw_client = None
        self._logs_client = None
        if self.enabled:
            try:
                self._cw_client = boto3.client("cloudwatch", region_name=self.region)
                self._logs_client = boto3.client("logs", region_name=self.region)
            except Exception as ex:
                log.warning("CloudWatch clients could not initialize: %s", ex)

    def increment_metric(self, name: str, delta: int = 1) -> None:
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
                log.debug("CloudWatch put_metric_data skipped: %s", ex)

    def record_request(self, method: str, path: str, status: int, duration_ms: int) -> None:
        with self._lock:
            self._total_requests += 1
            self._total_latency_ms += max(0, duration_ms)
            self._counters["api.requests"] += 1
            if status >= 500:
                self._counters["api.errors.5xx"] += 1
            elif status >= 400:
                self._counters["api.errors.4xx"] += 1

        # Never log Authorization tokens, passwords, or secrets
        log.info("API %s %s status=%d durationMs=%d", method, path, status, duration_ms)

        if self.enabled and self._logs_client:
            try:
                self._logs_client.put_log_events(
                    logGroupName=self.log_group,
                    logStreamName=self.log_stream,
                    logEvents=[
                        {
                            "timestamp": int(datetime.now(timezone.utc).timestamp() * 1000),
                            "message": f"API {method} {path} status={status} durationMs={duration_ms}",
                        }
                    ],
                )
            except Exception as ex:
                log.debug("CloudWatch put_log_events skipped: %s", ex)

    def get_snapshot(self) -> dict:
        with self._lock:
            avg = (
                round(self._total_latency_ms / self._total_requests)
                if self._total_requests > 0
                else 0
            )
            return {
                "cloudWatchEnabled": self.enabled,
                "totalRequests": self._total_requests,
                "avgLatencyMs": avg,
                "counters": dict(self._counters),
            }
