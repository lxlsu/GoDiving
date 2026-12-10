-- 潜水日志数据库结构
-- MySQL 8.0.20+ / 8.4 / 9.x / 26.x，字符集 utf8mb4
-- 使用方式：mysql -u root -p < server/sql/schema.sql

CREATE DATABASE IF NOT EXISTS `dive_log`
  DEFAULT CHARACTER SET utf8mb4
  DEFAULT COLLATE utf8mb4_unicode_ci;

USE `dive_log`;

SET NAMES utf8mb4;

-- 微信用户
CREATE TABLE IF NOT EXISTS `users` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `openid` VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL
    COMMENT '微信 openid；开发模式为 dev:<openid>，区分大小写',
  `nickname` VARCHAR(80) NOT NULL DEFAULT '潜水员',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_users_openid` (`openid`)
) ENGINE = InnoDB
  DEFAULT CHARSET = utf8mb4
  COLLATE = utf8mb4_unicode_ci
  COMMENT = '潜水日志用户';

-- 每一次下潜
-- bottle_count 为本次使用的瓶数；首页“总瓶数”由 SUM(bottle_count) 实时汇总，
-- 不单独保存冗余总数，避免新增、编辑、删除后累计值不一致。
CREATE TABLE IF NOT EXISTS `dive_logs` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `location` VARCHAR(120) NOT NULL COMMENT '潜水地点',
  `dive_time` DATETIME NOT NULL COMMENT '当地下潜时间',
  `bottle_count` TINYINT UNSIGNED NOT NULL COMMENT '本次瓶数',
  `notes` VARCHAR(500) NOT NULL DEFAULT '' COMMENT '潜水手记',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_dive_logs_user_time` (`user_id`, `dive_time`),
  CONSTRAINT `fk_dive_logs_user`
    FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
    ON DELETE CASCADE
) ENGINE = InnoDB
  DEFAULT CHARSET = utf8mb4
  COLLATE = utf8mb4_unicode_ci
  COMMENT = '潜水记录';

-- 潜水证照片：一个用户一行
-- 本地开发可把图片存 image_data（BLOB）；
-- 微信云托管正式环境使用 cloud_file_id（云存储 fileID），图片不经过 100KB 的 callContainer。
CREATE TABLE IF NOT EXISTS `dive_certificates` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `image_data` MEDIUMBLOB NULL COMMENT '本地开发的照片二进制；云存储模式为 NULL',
  `mime_type` VARCHAR(80) NOT NULL COMMENT 'image/jpeg、image/png、image/webp',
  `file_size` INT UNSIGNED NOT NULL COMMENT '照片字节数',
  `original_name` VARCHAR(255) NOT NULL DEFAULT '',
  `cloud_file_id` VARCHAR(512) NOT NULL DEFAULT '' COMMENT '微信云存储 fileID',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_dive_certificates_user` (`user_id`),
  CONSTRAINT `fk_dive_certificates_user`
    FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
    ON DELETE CASCADE
) ENGINE = InnoDB
  DEFAULT CHARSET = utf8mb4
  COLLATE = utf8mb4_unicode_ci
  COMMENT = '用户潜水证照片';
