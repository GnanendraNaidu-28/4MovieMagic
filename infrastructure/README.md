# MOVIE MAGIC — AWS Infrastructure & EC2 Setup

- [cloudformation-template.yaml](cloudformation-template.yaml) — Provisions **13 Amazon DynamoDB tables**, **4 SNS topics**, **S3 media bucket**, **CloudWatch LogGroup**, and the **EC2 IAM Role & Instance Profile**.
- [iam-ec2-instance-policy.json](iam-ec2-instance-policy.json) — Least-privilege IAM permissions policy attached to the EC2 instance role.
- [nginx/moviemagic.conf](nginx/moviemagic.conf) — Reverse proxy serving `frontend/` and forwarding `/api/*` and `/uploads/*` to Gunicorn on `127.0.0.1:8080`.
- [systemd/moviemagic-flask.service](systemd/moviemagic-flask.service) — Production systemd service running `gunicorn -c gunicorn.conf.py wsgi:application`.

See [EC2 Deployment Guide](../docs/ec2-deployment.md) for complete EC2 launch steps.
