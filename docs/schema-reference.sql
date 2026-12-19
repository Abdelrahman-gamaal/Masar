-- PROGRESS v1.0 | MySQL 8.4 / InnoDB | fresh schema only
-- Run in an empty database; DDL implicitly commits. Do not disable FK checks.
CREATE TABLE users (
 id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 name VARCHAR(100) NOT NULL,
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
CREATE TABLE journeys (
 id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 user_id INT UNSIGNED NOT NULL,
 name VARCHAR(150) NOT NULL,
 description TEXT NULL,
 icon VARCHAR(64) NOT NULL DEFAULT 'map',
 color CHAR(7) NOT NULL DEFAULT '#9299A3',
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 KEY idx_journeys_user (user_id),
 CONSTRAINT fk_journeys_user FOREIGN KEY (user_id) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
CREATE TABLE main_roads (
 id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 journey_id INT UNSIGNED NOT NULL,
 name VARCHAR(150) NOT NULL,
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 UNIQUE KEY uq_main_journey (journey_id),
 CONSTRAINT fk_main_journey FOREIGN KEY (journey_id) REFERENCES journeys(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
CREATE TABLE side_roads (
 id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 journey_id INT UNSIGNED NOT NULL,
 origin_milestone_id INT UNSIGNED NOT NULL,
 destination_milestone_id INT UNSIGNED NULL,
 requirement_type ENUM('REQUIRED','OPTIONAL') NOT NULL,
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 KEY idx_side_journey (journey_id),
 KEY idx_side_origin (origin_milestone_id),
 KEY idx_side_destination (destination_milestone_id),
 CONSTRAINT fk_side_journey FOREIGN KEY (journey_id) REFERENCES journeys(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
CREATE TABLE milestones (
 id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 main_road_id INT UNSIGNED NULL,
 side_road_id INT UNSIGNED NULL,
 name VARCHAR(150) NOT NULL,
 description TEXT NULL,
 notes TEXT NULL,
 status ENUM('NOT_STARTED','IN_PROGRESS','COMPLETED','ON_HOLD') NOT NULL DEFAULT 'NOT_STARTED',
 is_root BOOLEAN NOT NULL DEFAULT FALSE,
 position INT NOT NULL,
 x DOUBLE NOT NULL,
 y DOUBLE NOT NULL,
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 root_guard INT UNSIGNED GENERATED ALWAYS AS (CASE WHEN is_root = TRUE THEN side_road_id ELSE NULL END) STORED,
 UNIQUE KEY uq_main_position (main_road_id, position),
 UNIQUE KEY uq_side_position (side_road_id, position),
 UNIQUE KEY uq_root_guard (root_guard),
 CONSTRAINT ck_milestone_owner CHECK ((main_road_id IS NOT NULL AND side_road_id IS NULL) OR (main_road_id IS NULL AND side_road_id IS NOT NULL)),
 CONSTRAINT ck_milestone_root CHECK (is_root IN (0,1) AND (is_root = FALSE OR side_road_id IS NOT NULL)),
 -- Omit explicit referential actions on CHECK columns; InnoDB defaults to NO ACTION (= RESTRICT).
 CONSTRAINT fk_milestone_main FOREIGN KEY (main_road_id) REFERENCES main_roads(id),
 CONSTRAINT fk_milestone_side FOREIGN KEY (side_road_id) REFERENCES side_roads(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
-- Resolve DDL dependency cycle after both tables exist.
ALTER TABLE side_roads
 ADD CONSTRAINT fk_side_origin FOREIGN KEY (origin_milestone_id) REFERENCES milestones(id),
 ADD CONSTRAINT fk_side_destination FOREIGN KEY (destination_milestone_id) REFERENCES milestones(id) ON DELETE SET NULL;
CREATE TABLE milestone_resources (
 id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 milestone_id INT UNSIGNED NOT NULL,
 title VARCHAR(255) NOT NULL,
 url VARCHAR(2048) NOT NULL,
 position INT NOT NULL,
 UNIQUE KEY uq_resource_position (milestone_id, position),
 CONSTRAINT fk_resource_milestone FOREIGN KEY (milestone_id) REFERENCES milestones(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
