-- Esquema SQL para MySQL 8+ / MariaDB
CREATE DATABASE IF NOT EXISTS zoom_guias_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE zoom_guias_db;

CREATE TABLE IF NOT EXISTS guias_zoom (
  id VARCHAR(40) PRIMARY KEY,
  numero CHAR(10) NOT NULL,
  copiada TINYINT(1) NOT NULL DEFAULT 0,
  fecha_registro DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  fecha_copiado DATETIME(3) NULL,
  UNIQUE KEY uq_guias_zoom_numero (numero),
  KEY idx_guias_zoom_fecha_registro (fecha_registro DESC),
  CONSTRAINT chk_guias_zoom_10_digitos CHECK (numero REGEXP '^[0-9]{10}$')
) ENGINE=InnoDB;
