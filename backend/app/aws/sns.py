from datetime import datetime, timezone
import logging
import uuid
import boto3

log = logging.getLogger("moviemagic.sns")


class SnsNotificationService:
    """Publishes notifications to Amazon SNS in AWS mode and records every event in DynamoDB."""

    def __init__(self, config: dict, notification_repo):
        self.enabled = bool(config.get("AWS_SNS_ENABLED", False))
        self.region = config.get("AWS_REGION", "ap-south-1")
        self.topics: dict[str, str] = config.get("SNS_TOPICS", {})
        self.notification_repo = notification_repo
        self._client = None
        if self.enabled:
            try:
                self._client = boto3.client("sns", region_name=self.region)
            except Exception as ex:
                log.warning("Could not initialize boto3 SNS client: %s", ex)

    def publish(self, topic: str, event_type: str, subject: str, message: str) -> dict:
        notification_id = f"NTF-{uuid.uuid4().hex[:8].upper()}"
        now_iso = datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")
        topic_arn = (self.topics.get(topic) or "").strip()

        delivery_status = "LOCAL_MOCK_LOGGED"
        sns_message_id = None

        if self.enabled and self._client and topic_arn:
            try:
                resp = self._client.publish(
                    TopicArn=topic_arn,
                    Subject=subject[:100],
                    Message=message,
                    MessageAttributes={
                        "eventType": {"DataType": "String", "StringValue": event_type}
                    },
                )
                sns_message_id = resp.get("MessageId")
                delivery_status = "SNS_PUBLISHED"
                log.info("SNS published topic=%s msgId=%s", topic, sns_message_id)
            except Exception as ex:
                delivery_status = "SNS_ERROR"
                sns_message_id = str(ex)[:220]
                log.error("SNS publish failed for topic=%s: %s", topic, ex)
        else:
            log.info(
                "Notification [%s] topic=%s event=%s subject=%s",
                delivery_status,
                topic,
                event_type,
                subject,
            )

        record = {
            "id": notification_id,
            "notificationId": notification_id,
            "topic": topic or "system-events",
            "eventType": event_type,
            "subject": subject,
            "message": message,
            "deliveryStatus": delivery_status,
            "snsMessageId": sns_message_id,
            "createdAt": now_iso,
        }
        return self.notification_repo.save(record)
