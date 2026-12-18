# MOVIE MAGIC — Amazon EC2 Production Deployment Guide

## 1. Provision AWS Infrastructure
Deploy all **13 DynamoDB tables**, **4 SNS topics**, **S3 media bucket**, **CloudWatch LogGroup**, and the **EC2 IAM Role + Instance Profile** (`moviemagic-ec2-profile-prod`) using CloudFormation:

```bash
aws cloudformation deploy \
  --template-file infrastructure/cloudformation-template.yaml \
  --stack-name moviemagic-prod \
  --parameter-overrides EnvironmentName=prod TablePrefix=MovieMagic_ \
  --capabilities CAPABILITY_NAMED_IAM
```

## 2. Launch Amazon EC2 Instance
1. Launch an **Amazon Linux 2023** (or Ubuntu 24.04) `t3.small` / `t3.medium` EC2 instance.
2. Attach IAM Instance Profile **`moviemagic-ec2-profile-prod`** (no static AWS access keys in `.env` or Git).
3. Configure **Security Group Inbound Rules**:
   - Port `80` (HTTP) from `0.0.0.0/0` (or `443` HTTPS with ACM/Certbot SSL)
   - Port `22` (SSH) restricted to your admin IP
   - Port `8080` kept internal (`127.0.0.1:8080`, proxied by Nginx)

## 3. Install Runtime & Configure Flask on EC2
```bash
sudo dnf install -y python3 python3-pip nginx git
sudo mkdir -p /opt/moviemagic && sudo chown ec2-user:ec2-user /opt/moviemagic
# Copy MovieMagic-Flask/frontend and MovieMagic-Flask/backend into /opt/moviemagic/

cd /opt/moviemagic/backend
python3 -m venv .venv
.venv/bin/pip install --upgrade pip
.venv/bin/pip install -r requirements.txt
```

Create `/opt/moviemagic/backend/.env`:
```env
APP_MODE=aws
FLASK_ENV=production
FLASK_DEBUG=false
SERVER_HOST=127.0.0.1
SERVER_PORT=8080
CORS_ALLOWED_ORIGINS=https://your-ec2-domain-or-ip
JWT_SECRET=<strong-random-64-char-secret>
AWS_REGION=ap-south-1
DYNAMODB_TABLE_PREFIX=MovieMagic_
DYNAMODB_AUTO_CREATE=true
AWS_SNS_ENABLED=true
SNS_TOPIC_BOOKING_CONFIRMATIONS=<stack-output-arn>
SNS_TOPIC_BOOKING_CANCELLATIONS=<stack-output-arn>
SNS_TOPIC_ADMIN_ALERTS=<stack-output-arn>
SNS_TOPIC_SYSTEM_EVENTS=<stack-output-arn>
AWS_CLOUDWATCH_ENABLED=true
CLOUDWATCH_NAMESPACE=MovieMagic/Backend
CLOUDWATCH_LOG_GROUP=/moviemagic/backend
AWS_S3_ENABLED=true
S3_MEDIA_BUCKET=<stack-output-bucket>
```

## 4. Enable Gunicorn (`systemd`) + Nginx
```bash
sudo cp /opt/moviemagic/infrastructure/systemd/moviemagic-flask.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now moviemagic-flask

sudo cp /opt/moviemagic/infrastructure/nginx/moviemagic.conf /etc/nginx/conf.d/moviemagic.conf
sudo nginx -t && sudo systemctl enable --now nginx
```

Verify health: `curl http://localhost/api/v1/health`
