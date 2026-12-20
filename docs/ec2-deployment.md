# MOVIE MAGIC — AWS EC2 Deployment Guide

## 1. Existing AWS Infrastructure

The following AWS resources have already been configured in the `ap-southeast-2` region.

| Resource | Existing configuration |
|---|---|
| EC2 IAM Role | MovieMagic-EC2-Role |
| Instance Profile | MovieMagic-EC2-Profile |
| Security Group | MovieMagic-Web-SG |
| DynamoDB Tables | 13 existing tables |
| SNS Topic | MovieMagic-BookingNotifications |
| CloudWatch Log Group | /moviemagic/backend |
| CloudWatch Log Stream | flask-api |
| Metrics Namespace | MovieMagic/Backend |

**IMPORTANT:**
- Do not deploy the CloudFormation template.
- Do not create duplicate DynamoDB tables.
- Do not create another SNS topic.
- Reuse the existing AWS resources.

## 2. EC2 Instance Configuration

Planned configuration:

- Operating System: Ubuntu Server 24.04 LTS
- Instance Type: t3.small
- Region: ap-southeast-2
- IAM Instance Profile: MovieMagic-EC2-Profile
- Security Group: MovieMagic-Web-SG
- Root Volume: 16 GiB gp3
- Public IPv4: Enabled

Use AWS Systems Manager Session Manager for server access.

Do not open SSH port 22 unless separately required and secured.

Review AWS pricing and available credits before launching EC2.

## 3. Connect to EC2

After launching the instance:

1. Open AWS EC2 Console.
2. Select the Movie Magic instance.
3. Click Connect.
4. Select Session Manager.
5. Click Connect.

Verify Ubuntu:

```bash
lsb_release -a
```

## 4. Install Required Software

Update Ubuntu:

```bash
sudo apt update
sudo apt upgrade -y
```

Install dependencies:

```bash
sudo apt install -y python3 python3-venv python3-pip nginx git
```

Verify installations:

```bash
python3 --version
nginx -v
git --version
```

## 5. Download Movie Magic from GitHub

Create the application directory:

```bash
sudo mkdir -p /opt/moviemagic
sudo chown ubuntu:ubuntu /opt/moviemagic
```

Clone the GitHub repository:

```bash
git clone https://github.com/GnanendraNaidu-28/4MovieMagic.git /opt/moviemagic
```

Verify project files:

```bash
ls -la /opt/moviemagic
```

## 6. Set Up Python Environment

Move into the backend directory:

```bash
cd /opt/moviemagic/backend
```

Create a virtual environment:

```bash
python3 -m venv .venv
```

Activate it:

```bash
source .venv/bin/activate
```

Upgrade pip:

```bash
python -m pip install --upgrade pip
```

Install project dependencies:

```bash
pip install -r requirements.txt
```

## 7. Configure Environment Variables

Move into the backend directory:

```bash
cd /opt/moviemagic/backend
```

Create the environment configuration file:

```bash
nano .env
```

Add the following configuration:

```env
APP_MODE=aws

FLASK_DEBUG=false
SERVER_HOST=0.0.0.0
SERVER_PORT=8080

JWT_SECRET=REPLACE_WITH_A_SECURE_RANDOM_SECRET

ADMIN_BOOTSTRAP_USERNAME=admin
ADMIN_BOOTSTRAP_EMAIL=YOUR_ADMIN_EMAIL
ADMIN_BOOTSTRAP_PASSWORD=REPLACE_WITH_A_STRONG_UNIQUE_PASSWORD
ADMIN_REQUIRE_PASSWORD_CHANGE=true

AWS_REGION=ap-southeast-2

DYNAMODB_AUTO_CREATE=false
DYNAMODB_TABLE_PREFIX=MovieMagic_

AWS_SNS_ENABLED=true
SNS_TOPIC_BOOKING_CONFIRMATIONS=arn:aws:sns:ap-southeast-2:485100454399:MovieMagic-BookingNotifications

AWS_CLOUDWATCH_ENABLED=true
CLOUDWATCH_NAMESPACE=MovieMagic/Backend
CLOUDWATCH_LOG_GROUP=/moviemagic/backend
CLOUDWATCH_LOG_STREAM=flask-api

AWS_S3_ENABLED=false

PUBLIC_BASE_URL=http://YOUR_EC2_PUBLIC_IP
CORS_ALLOWED_ORIGINS=http://YOUR_EC2_PUBLIC_IP
```

Replace the placeholder values before running the application:

- `JWT_SECRET`: A securely generated random secret.
- `YOUR_ADMIN_EMAIL`: Your administrator email address.
- `ADMIN_BOOTSTRAP_PASSWORD`: A strong, unique password.
- `YOUR_EC2_PUBLIC_IP`: The EC2 public IP address, once available.

Do not add AWS access keys. The EC2 IAM instance profile provides AWS permissions.

Save the file and exit nano:

1. Press `Ctrl + O`.
2. Press `Enter`.
3. Press `Ctrl + X`.

Restrict access to the environment file:

```bash
chmod 600 .env
```

## 8. Prepare Initial Database Seeding

All 13 existing DynamoDB tables have been checked in the AWS Console. They currently contain zero items.

Movie Magic will use its existing DynamoDB tables with the `MovieMagic_` prefix.

### 8.1 Configure Initial Seeding

Open the backend environment file:

```bash
cd /opt/moviemagic/backend
nano .env
```

Ensure this setting is present:

```env
SKIP_SEED=false
```

Save the file using:

1. Press `Ctrl + O`.
2. Press `Enter`.
3. Press `Ctrl + X`.

### 8.2 Verify AWS Permissions

Confirm that the EC2 instance is using the existing `MovieMagic-EC2-Profile` instance profile.

Do not configure static AWS access keys.

### 8.3 Run Initial Seeding

The application seeder initializes the default Movie Magic data, including:

- Movies
- Theatres
- Screens
- Showtimes
- Snacks
- Initial administrator account
- Default application settings

Initial seeding must be performed only once, before starting the Gunicorn service.
Run this command in the Ubuntu EC2 terminal:

```bash
cd /opt/moviemagic/backend
.venv/bin/python -c "from app import create_app; create_app()"
```

Do not run this command while Gunicorn is running.

Do not start multiple application workers while initial seeding is enabled.

### 8.4 Verify Database Records

After seeding, open the AWS DynamoDB Console.

Select the `ap-southeast-2` region and verify that the expected records appear in the existing tables.

Do not delete, recreate, or manually populate the tables.

### 8.5 Disable Automatic Seeding

After successful verification, return to the Ubuntu terminal:

```bash
cd /opt/moviemagic/backend
nano .env
```

Change:

```env
SKIP_SEED=false
```

To:

```env
SKIP_SEED=true
```

Save the file.

This prevents the application from running the initial seeder whenever Gunicorn workers start.

**Important:** Do not start the Gunicorn service until the initial seeding and database verification are successful.

## 9. Configure Gunicorn Service

Copy the systemd service configuration into the system directory:

```bash
sudo cp /opt/moviemagic/infrastructure/systemd/moviemagic-flask.service /etc/systemd/system/moviemagic-flask.service
```

Reload systemd:

```bash

sudo systemctl daemon-reload
```

Enable the Movie Magic service to start automatically when Ubuntu boots:

```bash
sudo systemctl enable moviemagic-flask
```

The service will be started after the environment configuration and initial database seeding have been verified.

## 10. Configure Nginx

Copy the Movie Magic Nginx configuration:

```bash
sudo cp /opt/moviemagic/infrastructure/nginx/moviemagic.conf /etc/nginx/sites-available/moviemagic
```

Enable the Movie Magic website:

```bash
sudo ln -s /etc/nginx/sites-available/moviemagic /etc/nginx/sites-enabled/moviemagic
```

Remove the default Nginx website:

```bash
sudo rm -f /etc/nginx/sites-enabled/default
```

Check the Nginx configuration:

```bash
sudo nginx -t
```

If the configuration test is successful, reload Nginx:

```bash
sudo systemctl reload nginx
```

Nginx will serve the frontend on HTTP port 80 and forward `/api/` requests to the Flask application on `127.0.0.1:8080`.

## 11. Start Movie Magic

After verifying the environment configuration and completing the initial database seeding, start the Flask service:

```bash
sudo systemctl start moviemagic-flask
```

Check the service status:

```bash
sudo systemctl status moviemagic-flask
```

If the service is running, check the application logs:

```bash
sudo journalctl -u moviemagic-flask -n 50 --no-pager
```

Check whether Flask responds locally:

```bash
curl -i http://127.0.0.1:8080/api/v1/health
```

Check whether Nginx responds:

```bash
curl -I http://127.0.0.1/
```

If either service reports an error, investigate and fix it before continuing.

## 12. Verify Public Website Access

After the EC2 instance is running and both Flask and Nginx are working, find the instance's Public IPv4 address in the AWS EC2 console.

Open the following address in a browser:

```text
http://YOUR_EC2_PUBLIC_IP
```

Verify the following:

- Movie Magic homepage loads successfully.
- Movie listings are displayed.
- Movie details and showtimes work.
- Seat selection works.
- Snack selection works.
- Booking summary and instant confirmation work.
- Booking confirmation email is received.
- Admin login works.
- The website can be accessed from another device.

Check the Flask service if the website does not load:

```bash
sudo systemctl status moviemagic-flask
```

Check Nginx:

```bash
sudo systemctl status nginx
```

Check application logs:

```bash
sudo journalctl -u moviemagic-flask -n 100 --no-pager
```

**Important:** This deployment initially uses HTTP. Configure HTTPS with a valid SSL certificate before using the website for real users.

## 13. Verify CloudWatch Monitoring

After Movie Magic is running, verify that AWS CloudWatch is receiving application logs.

Open the AWS Management Console and navigate to **CloudWatch**.

Select the `ap-southeast-2` region.

### Verify Logs

1. Open **Logs → Log groups**.
2. Open `/moviemagic/backend`.
3. Open the `flask-api` log stream.
4. Check whether Movie Magic API request logs are appearing.

### Verify Metrics

1. Open **Metrics → All metrics**.
2. Find the `MovieMagic/Backend` namespace.
3. Check whether application metrics are available.

### Verify Application Logging

On the EC2 Ubuntu terminal, run:

```bash
sudo journalctl -u moviemagic-flask -n 50 --no-pager
```

If logs or metrics are missing, check the EC2 IAM role permissions and the CloudWatch configuration in the `.env` file.

Expected configuration:

```env
AWS_CLOUDWATCH_ENABLED=true
CLOUDWATCH_NAMESPACE=MovieMagic/Backend
CLOUDWATCH_LOG_GROUP=/moviemagic/backend
CLOUDWATCH_LOG_STREAM=flask-api
```

## 14. Verify SNS Booking Notifications

Movie Magic uses Amazon Simple Notification Service (SNS) to send booking confirmation notifications.

The existing SNS topic is:

```text
MovieMagic-BookingNotifications
```

Region:

```text
ap-southeast-2
```

### Verify SNS Configuration

1. Open the AWS Management Console.
2. Navigate to Amazon SNS.
3. Select the `ap-southeast-2` region.
4. Open the existing `MovieMagic-BookingNotifications` topic.
5. Verify that the email subscription is confirmed.

### Verify Environment Configuration

Check that the backend `.env` file contains:

```env
AWS_SNS_ENABLED=true
AWS_REGION=ap-southeast-2
SNS_TOPIC_BOOKING_CONFIRMATIONS=arn:aws:sns:ap-southeast-2:485100454399:MovieMagic-BookingNotifications
```

### Test Booking Confirmation

After deployment:

1. Open the Movie Magic website.
2. Complete a test booking.
3. Check that the booking is confirmed.
4. Verify that the confirmation email arrives.

**Important:** Reuse the existing SNS topic. Do not create another topic or replace the existing subscription.

## 15. Verify EC2 IAM Security

Movie Magic uses an EC2 IAM instance profile to access AWS services securely.

Existing IAM configuration:

- IAM Role: `MovieMagic-EC2-Role`
- Instance Profile: `MovieMagic-EC2-Profile`

### Verify Instance Profile

1. Open the AWS EC2 console.
2. Select the Movie Magic EC2 instance.
3. Open the **Security** tab.
4. Verify that `MovieMagic-EC2-Role` is attached.

### Verify AWS Access

After connecting through Session Manager, run:

```bash
/opt/moviemagic/backend/.venv/bin/python -c "import boto3; print(boto3.client('sts', region_name='ap-southeast-2').get_caller_identity())"
```

The returned identity should show the Movie Magic EC2 IAM role.

### Security Rules

- Do not store AWS access keys in `.env`.
- Do not share the administrator password.
- Keep `.env` permissions restricted using `chmod 600 .env`.
- Keep SSH port 22 closed when using Session Manager.
- Do not expose Flask port 8080 publicly.
- Allow public website traffic through Nginx on port 80.
- Configure HTTPS before using the website for real users.
