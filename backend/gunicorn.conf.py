import multiprocessing

bind = "127.0.0.1:8080"
workers = max(2, min(4, multiprocessing.cpu_count()))
threads = 4
timeout = 60
graceful_timeout = 30
accesslog = "-"
errorlog = "-"
loglevel = "info"
