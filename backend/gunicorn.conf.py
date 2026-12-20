bind = "127.0.0.1:8080"

# Optimized for AWS EC2 t3.small (2 vCPU, 2 GiB RAM)
workers = 2
threads = 2

timeout = 60
graceful_timeout = 30

accesslog = "-"
errorlog = "-"
loglevel = "info"
