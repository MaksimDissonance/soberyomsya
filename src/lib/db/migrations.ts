export interface Migration {
  version: number;
  name: string;
  sql: string;
}

export const MIGRATIONS: Migration[] = [
  {
    version: 1,
    name: "initial schema",
    sql: `
      CREATE TABLE users (
        id TEXT PRIMARY KEY,
        email TEXT NOT NULL UNIQUE COLLATE NOCASE,
        password_hash TEXT NOT NULL,
        display_name TEXT NOT NULL DEFAULT '',
        bio TEXT NOT NULL DEFAULT '',
        avatar_config TEXT NOT NULL DEFAULT '',
        role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
        banned_at TEXT,
        created_at TEXT NOT NULL
      );

      CREATE TABLE sessions (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        token_hash TEXT NOT NULL UNIQUE,
        expires_at TEXT NOT NULL,
        created_at TEXT NOT NULL
      );
      CREATE INDEX sessions_user_idx ON sessions(user_id);
      CREATE INDEX sessions_expires_idx ON sessions(expires_at);

      CREATE TABLE password_reset_tokens (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        token_hash TEXT NOT NULL UNIQUE,
        expires_at TEXT NOT NULL,
        used_at TEXT,
        created_at TEXT NOT NULL
      );
      CREATE INDEX password_reset_tokens_user_idx ON password_reset_tokens(user_id);

      CREATE TABLE activities (
        id TEXT PRIMARY KEY,
        kind TEXT NOT NULL CHECK (kind IN ('meetup', 'event')),
        title TEXT NOT NULL,
        description TEXT NOT NULL,
        category TEXT NOT NULL CHECK (category IN ('board_games', 'walks', 'sport', 'culture', 'creativity', 'learning', 'other')),
        starts_at TEXT NOT NULL,
        city TEXT NOT NULL,
        place TEXT NOT NULL,
        source_url TEXT,
        max_participants INTEGER,
        organizer_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'cancelled')),
        cancelled_at TEXT,
        hidden_at TEXT,
        created_at TEXT NOT NULL,
        CHECK (
          (kind = 'meetup' AND max_participants IS NOT NULL AND max_participants BETWEEN 2 AND 50 AND source_url IS NULL)
          OR
          (kind = 'event' AND max_participants IS NULL AND source_url IS NOT NULL)
        )
      );
      CREATE INDEX activities_catalog_idx ON activities(status, hidden_at, starts_at);
      CREATE INDEX activities_organizer_idx ON activities(organizer_id);

      CREATE TABLE participants (
        activity_id TEXT NOT NULL REFERENCES activities(id) ON DELETE CASCADE,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        joined_at TEXT NOT NULL,
        PRIMARY KEY (activity_id, user_id)
      );
      CREATE INDEX participants_user_idx ON participants(user_id);

      CREATE TABLE messages (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        activity_id TEXT NOT NULL REFERENCES activities(id) ON DELETE CASCADE,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        body TEXT NOT NULL CHECK (length(body) BETWEEN 1 AND 1000),
        created_at TEXT NOT NULL
      );
      CREATE INDEX messages_activity_idx ON messages(activity_id, id);

      CREATE TABLE reports (
        id TEXT PRIMARY KEY,
        reporter_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        target_type TEXT NOT NULL CHECK (target_type IN ('activity', 'user')),
        target_activity_id TEXT REFERENCES activities(id) ON DELETE CASCADE,
        target_user_id TEXT REFERENCES users(id) ON DELETE CASCADE,
        reason TEXT NOT NULL CHECK (reason IN ('spam', 'unsafe', 'abuse', 'other')),
        comment TEXT NOT NULL DEFAULT '',
        status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'reviewed', 'dismissed')),
        created_at TEXT NOT NULL,
        CHECK (
          (target_type = 'activity' AND target_activity_id IS NOT NULL AND target_user_id IS NULL)
          OR
          (target_type = 'user' AND target_user_id IS NOT NULL AND target_activity_id IS NULL)
        )
      );
      CREATE UNIQUE INDEX reports_unique_activity_idx ON reports(reporter_id, target_activity_id) WHERE target_type = 'activity';
      CREATE UNIQUE INDEX reports_unique_user_idx ON reports(reporter_id, target_user_id) WHERE target_type = 'user';
      CREATE INDEX reports_status_idx ON reports(status, created_at);
      CREATE INDEX reports_activity_idx ON reports(target_activity_id) WHERE target_type = 'activity';
      CREATE INDEX reports_user_idx ON reports(target_user_id) WHERE target_type = 'user';

      CREATE TABLE user_blocks (
        blocker_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        blocked_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        created_at TEXT NOT NULL,
        PRIMARY KEY (blocker_id, blocked_id),
        CHECK (blocker_id <> blocked_id)
      );
      CREATE INDEX user_blocks_blocked_idx ON user_blocks(blocked_id);

      CREATE TABLE settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      INSERT INTO settings (key, value, updated_at)
      VALUES ('theme', 'clean-blue', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'));
    `,
  },
  {
    version: 2,
    name: "launch readiness: group minimum, attendance, reputation, notifications",
    sql: `
      ALTER TABLE users ADD COLUMN verified_organizer_at TEXT;

      ALTER TABLE activities ADD COLUMN min_participants INTEGER;
      ALTER TABLE activities ADD COLUMN district TEXT NOT NULL DEFAULT '';
      ALTER TABLE activities ADD COLUMN cancel_reason TEXT NOT NULL DEFAULT '';
      ALTER TABLE activities ADD COLUMN reminder_24_sent_at TEXT;
      ALTER TABLE activities ADD COLUMN reminder_2_sent_at TEXT;

      UPDATE activities
      SET min_participants = 2
      WHERE kind = 'meetup' AND min_participants IS NULL;

      ALTER TABLE participants ADD COLUMN attended INTEGER CHECK (attended IN (0, 1));
      ALTER TABLE participants ADD COLUMN attendance_marked_at TEXT;

      CREATE TABLE notifications (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        type TEXT NOT NULL,
        title TEXT NOT NULL,
        body TEXT NOT NULL,
        link TEXT NOT NULL,
        created_at TEXT NOT NULL,
        read_at TEXT,
        emailed_at TEXT
      );
      CREATE INDEX notifications_user_idx ON notifications(user_id, created_at);
      CREATE INDEX notifications_unread_idx ON notifications(user_id, read_at);
      CREATE INDEX notifications_email_idx ON notifications(emailed_at, created_at);
    `,
  },
  {
    version: 3,
    name: "custom uploaded user avatars",
    sql: `
      ALTER TABLE users ADD COLUMN avatar_image TEXT;
    `,
  },
  {
    version: 4,
    name: "admin chat moderation and audit log",
    sql: `
      ALTER TABLE activities ADD COLUMN chat_closed_at TEXT;
      ALTER TABLE activities ADD COLUMN chat_closed_by TEXT;

      CREATE TABLE audit_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        actor_id TEXT,
        actor_name TEXT NOT NULL DEFAULT '',
        actor_email TEXT NOT NULL DEFAULT '',
        action TEXT NOT NULL,
        target_type TEXT NOT NULL DEFAULT '',
        target_id TEXT NOT NULL DEFAULT '',
        summary TEXT NOT NULL,
        created_at TEXT NOT NULL
      );
      CREATE INDEX audit_logs_created_idx ON audit_logs(created_at DESC, id DESC);
      CREATE INDEX audit_logs_action_idx ON audit_logs(action, created_at DESC);
    `,
  },
];
