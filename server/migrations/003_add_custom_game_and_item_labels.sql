ALTER TABLE expenses
    ADD COLUMN custom_game_title VARCHAR(150) NULL AFTER game_id;

ALTER TABLE posts
    ADD COLUMN custom_game_title VARCHAR(150) NULL AFTER game_id,
    ADD COLUMN custom_item_name VARCHAR(150) NULL AFTER item_id;
