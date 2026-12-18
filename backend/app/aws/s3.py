from pathlib import Path
import uuid
import boto3
from app.utils.errors import ApiError
from app.utils.serializers import sanitize_filename

ALLOWED_EXTENSIONS = {".png", ".jpg", ".jpeg", ".webp", ".svg"}
ALLOWED_FOLDERS = {"posters", "snacks", "theatres", "media"}


class S3MediaService:
    """Stores media files locally in development or in Amazon S3 via Boto3 in AWS mode."""

    def __init__(self, config: dict):
        self.s3_enabled = bool(config.get("AWS_S3_ENABLED", False))
        self.bucket = (config.get("S3_MEDIA_BUCKET") or "").strip()
        self.public_s3_base = (config.get("S3_PUBLIC_BASE_URL") or "").strip().rstrip("/")
        self.region = config.get("AWS_REGION", "ap-south-1")
        self.local_dir = Path(config["LOCAL_UPLOAD_DIR"])
        self.public_base_url = config.get("PUBLIC_BASE_URL", "http://localhost:8080")
        self._s3 = None
        if self.s3_enabled and self.bucket:
            self._s3 = boto3.client("s3", region_name=self.region)

    def upload_image(self, file_storage, folder: str = "posters", request_host_url: str | None = None) -> dict:
        if file_storage is None or not file_storage.filename:
            raise ApiError(400, "Please choose an image file to upload.")

        clean_folder = (folder or "posters").strip().lower()
        if clean_folder not in ALLOWED_FOLDERS:
            clean_folder = "media"

        safe_name = sanitize_filename(file_storage.filename)
        ext = Path(safe_name).suffix.lower()
        if ext not in ALLOWED_EXTENSIONS:
            raise ApiError(
                400,
                "Only PNG, JPG, JPEG, WEBP, and SVG image files are permitted.",
            )

        raw_bytes = file_storage.read()
        if not raw_bytes:
            raise ApiError(400, "Uploaded file is empty.")

        object_key = f"{clean_folder}/{uuid.uuid4().hex[:12]}{ext}"

        if self.s3_enabled and self._s3 and self.bucket:
            content_type = file_storage.mimetype or (
                "image/svg+xml" if ext == ".svg" else "image/png"
            )
            self._s3.put_object(
                Bucket=self.bucket,
                Key=object_key,
                Body=raw_bytes,
                ContentType=content_type,
            )
            url = (
                f"{self.public_s3_base}/{object_key}"
                if self.public_s3_base
                else f"https://{self.bucket}.s3.{self.region}.amazonaws.com/{object_key}"
            )
            return {
                "storage": "AMAZON_S3",
                "key": object_key,
                "url": url,
                "bucket": self.bucket,
            }

        target_path = self.local_dir / object_key
        target_path.parent.mkdir(parents=True, exist_ok=True)
        target_path.write_bytes(raw_bytes)

        base = (request_host_url or self.public_base_url).rstrip("/")
        return {
            "storage": "LOCAL_MEDIA",
            "key": object_key,
            "url": f"{base}/uploads/{object_key}",
        }
