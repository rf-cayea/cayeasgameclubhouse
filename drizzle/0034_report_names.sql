ALTER TABLE support_tickets ADD COLUMN reported_user_id TEXT;
CREATE TABLE IF NOT EXISTS social_name_changes (user_id TEXT PRIMARY KEY, changes INTEGER NOT NULL DEFAULT 0);
CREATE TRIGGER IF NOT EXISTS social_name_limit BEFORE UPDATE OF gamer_name ON social_profiles
WHEN lower(NEW.gamer_name) <> lower(OLD.gamer_name) AND OLD.gamer_name NOT LIKE 'player\_%' ESCAPE '\'
BEGIN
  SELECT CASE WHEN coalesce((SELECT changes FROM social_name_changes WHERE user_id=OLD.user_id),0)>=1 THEN RAISE(ABORT,'username_change_limit') END;
  INSERT INTO social_name_changes(user_id,changes) VALUES(OLD.user_id,1) ON CONFLICT(user_id) DO UPDATE SET changes=changes+1;
END;
