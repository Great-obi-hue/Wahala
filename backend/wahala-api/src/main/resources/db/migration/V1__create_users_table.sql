CREATE TABLE users (
                       id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                       firebase_uid VARCHAR(128) NOT NULL UNIQUE,
                       display_name VARCHAR(100) NOT NULL,
                       avatar_url VARCHAR(500),
                       city VARCHAR(100),
                       helpful_score INTEGER NOT NULL DEFAULT 0
);