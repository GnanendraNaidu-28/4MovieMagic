import os
import sys
from pathlib import Path
import pytest
from moto import mock_aws

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app import create_app


@pytest.fixture()
def aws_mock_env(tmp_path):
    with mock_aws():
        old_ep = os.environ.pop("DYNAMODB_ENDPOINT", None)
        os.environ["AWS_ACCESS_KEY_ID"] = "testing"
        os.environ["AWS_SECRET_ACCESS_KEY"] = "testing"
        os.environ["AWS_DEFAULT_REGION"] = "ap-south-1"
        try:
            app = create_app(
                {
                    "TESTING": True,
                    "APP_MODE": "local",
                    "DYNAMODB_ENDPOINT": "",
                    "AWS_REGION": "ap-south-1",
                    "DYNAMODB_TABLE_PREFIX": "TestMM_",
                    "DYNAMODB_AUTO_CREATE": True,
                    "LOCAL_UPLOAD_DIR": str(tmp_path / "uploads"),
                    "JWT_SECRET": "PytestJwtSecretKeyMustBeAtLeast32CharactersLong2026!",
                }
            )
            yield app
        finally:
            if old_ep is not None:
                os.environ["DYNAMODB_ENDPOINT"] = old_ep


@pytest.fixture()
def client(aws_mock_env):
    return aws_mock_env.test_client()
