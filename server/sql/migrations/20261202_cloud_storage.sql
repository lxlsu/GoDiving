-- 已有本地数据库升级：潜水证照片改为支持微信云存储 fileID
-- 在已经执行过旧版 schema.sql 的数据库上执行一次：
--   mysql --default-character-set=utf8mb4 -u root -p dive_log < server/sql/migrations/20261202_cloud_storage.sql

ALTER TABLE `dive_certificates`
  MODIFY COLUMN `image_data` MEDIUMBLOB NULL
    COMMENT '本地开发的照片二进制；云存储模式为 NULL',
  ADD COLUMN `cloud_file_id` VARCHAR(512) NOT NULL DEFAULT ''
    COMMENT '微信云存储 fileID'
    AFTER `original_name`;
