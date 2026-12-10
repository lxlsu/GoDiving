-- 本机 MySQL 开发账号（MySQL 8.0.20+）
-- 先执行 schema.sql，再用 root 执行本文件：
--   "C:\Program Files\MySQL\MySQL Server 26.10\bin\mysql.exe" -h 127.0.0.1 -P 3307 -u root -p < server\sql\create-local-user.sql
--
-- 本脚本可以重复执行，会把 dive_app 的密码重置为 DiveLog_2026@App。

CREATE USER IF NOT EXISTS 'dive_app'@'localhost' IDENTIFIED BY 'DiveLog_2026@App';
ALTER USER 'dive_app'@'localhost' IDENTIFIED BY 'DiveLog_2026@App';

CREATE USER IF NOT EXISTS 'dive_app'@'%' IDENTIFIED BY 'DiveLog_2026@App';
ALTER USER 'dive_app'@'%' IDENTIFIED BY 'DiveLog_2026@App';

GRANT ALL PRIVILEGES ON `dive_log`.* TO 'dive_app'@'localhost';
GRANT ALL PRIVILEGES ON `dive_log`.* TO 'dive_app'@'%';

FLUSH PRIVILEGES;
