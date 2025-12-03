const sqlite3 = require('sqlite3').verbose();
const path = require('path');

// Create database connection
const dbPath = path.join(__dirname, 'users.db');
const db = new sqlite3.Database(dbPath);

// Initialize database tables
db.serialize(() => {
  db.run(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      spotify_user_id TEXT UNIQUE NOT NULL,
      email TEXT NOT NULL,
      access_token TEXT,
      refresh_token TEXT NOT NULL,
      token_expires_at INTEGER,
      created_at INTEGER DEFAULT (strftime('%s', 'now')),
      updated_at INTEGER DEFAULT (strftime('%s', 'now'))
    )
  `);

  console.log('Database initialized successfully');
});

// Helper functions
const userDb = {
  // Save or update user
  saveUser: (userData) => {
    return new Promise((resolve, reject) => {
      const { spotifyUserId, email, accessToken, refreshToken, expiresAt } = userData;

      db.run(
        `INSERT INTO users (spotify_user_id, email, access_token, refresh_token, token_expires_at, updated_at)
         VALUES (?, ?, ?, ?, ?, strftime('%s', 'now'))
         ON CONFLICT(spotify_user_id)
         DO UPDATE SET
           email = excluded.email,
           access_token = excluded.access_token,
           refresh_token = excluded.refresh_token,
           token_expires_at = excluded.token_expires_at,
           updated_at = strftime('%s', 'now')`,
        [spotifyUserId, email, accessToken, refreshToken, expiresAt],
        function(err) {
          if (err) reject(err);
          else resolve(this.lastID);
        }
      );
    });
  },

  // Get user by Spotify ID
  getUserBySpotifyId: (spotifyUserId) => {
    return new Promise((resolve, reject) => {
      db.get(
        'SELECT * FROM users WHERE spotify_user_id = ?',
        [spotifyUserId],
        (err, row) => {
          if (err) reject(err);
          else resolve(row);
        }
      );
    });
  },

  // Get all users for scheduled emails
  getAllUsers: () => {
    return new Promise((resolve, reject) => {
      db.all('SELECT * FROM users', [], (err, rows) => {
        if (err) reject(err);
        else resolve(rows);
      });
    });
  },

  // Update user tokens
  updateTokens: (spotifyUserId, accessToken, expiresAt) => {
    return new Promise((resolve, reject) => {
      db.run(
        `UPDATE users
         SET access_token = ?, token_expires_at = ?, updated_at = strftime('%s', 'now')
         WHERE spotify_user_id = ?`,
        [accessToken, expiresAt, spotifyUserId],
        (err) => {
          if (err) reject(err);
          else resolve();
        }
      );
    });
  },

  // Delete user
  deleteUser: (spotifyUserId) => {
    return new Promise((resolve, reject) => {
      db.run(
        'DELETE FROM users WHERE spotify_user_id = ?',
        [spotifyUserId],
        (err) => {
          if (err) reject(err);
          else resolve();
        }
      );
    });
  }
};

module.exports = { db, userDb };
