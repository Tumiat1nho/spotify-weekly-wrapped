require('dotenv').config();
const express = require('express');
const SpotifyWebApi = require('spotify-web-api-node');
const path = require('path');
const { userDb } = require('./database');
const { initScheduler } = require('./scheduler');

const app = express();
const PORT = process.env.PORT || 3000;

// Configure Spotify API
const spotifyApi = new SpotifyWebApi({
  clientId: process.env.SPOTIFY_CLIENT_ID,
  clientSecret: process.env.SPOTIFY_CLIENT_SECRET,
  redirectUri: process.env.REDIRECT_URI
});

// Store user tokens (in production, use a proper database)
const userTokens = new Map();

// Middleware
app.use(express.static('public'));
app.use(express.json());

// Initialize scheduler for weekly emails
initScheduler();

// Scopes required for accessing user data
const scopes = [
  'user-top-read',
  'user-read-recently-played',
  'user-read-private',
  'user-read-email'
];

// Route: Home page
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Route: Login - redirects to Spotify authorization
app.get('/login', (req, res) => {
  const authorizeURL = spotifyApi.createAuthorizeURL(scopes, 'state', true);
  console.log('Redirecting to:', authorizeURL);
  console.log('Using redirect_uri:', process.env.REDIRECT_URI);
  res.redirect(authorizeURL);
});

// Route: Callback - handles Spotify OAuth callback
app.get('/callback', async (req, res) => {
  const { code } = req.query;

  try {
    const data = await spotifyApi.authorizationCodeGrant(code);
    const { access_token, refresh_token, expires_in } = data.body;

    // Set credentials
    spotifyApi.setAccessToken(access_token);
    spotifyApi.setRefreshToken(refresh_token);

    // Get user ID
    const userData = await spotifyApi.getMe();
    const userId = userData.body.id;

    // Store tokens (in production, use a database and proper session management)
    userTokens.set(userId, {
      accessToken: access_token,
      refreshToken: refresh_token,
      expiresAt: Date.now() + expires_in * 1000
    });

    // Redirect to dashboard with user ID
    res.redirect(`/dashboard.html?userId=${userId}`);
  } catch (error) {
    console.error('Error during authentication:', error);
    res.redirect('/?error=auth_failed');
  }
});

// Route: Get weekly wrapped data
app.get('/api/weekly-wrapped', async (req, res) => {
  const { userId } = req.query;

  if (!userId || !userTokens.has(userId)) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  try {
    const tokens = userTokens.get(userId);

    // Check if token expired and refresh if needed
    if (Date.now() >= tokens.expiresAt) {
      spotifyApi.setRefreshToken(tokens.refreshToken);
      const data = await spotifyApi.refreshAccessToken();
      tokens.accessToken = data.body.access_token;
      tokens.expiresAt = Date.now() + data.body.expires_in * 1000;
      userTokens.set(userId, tokens);
    }

    spotifyApi.setAccessToken(tokens.accessToken);

    // Fetch data in parallel
    const [topTracksShort, topArtistsShort, recentlyPlayed, userData] = await Promise.all([
      spotifyApi.getMyTopTracks({ time_range: 'short_term', limit: 10 }),
      spotifyApi.getMyTopArtists({ time_range: 'short_term', limit: 10 }),
      spotifyApi.getMyRecentlyPlayedTracks({ limit: 50 }),
      spotifyApi.getMe()
    ]);

    // Process recently played tracks to get weekly stats
    const weekAgo = Date.now() - (7 * 24 * 60 * 60 * 1000);
    const weeklyTracks = recentlyPlayed.body.items.filter(item =>
      new Date(item.played_at).getTime() >= weekAgo
    );

    // Calculate total listening time (estimate: 3 minutes per track average)
    const totalMinutes = weeklyTracks.length * 3;
    const totalHours = Math.floor(totalMinutes / 60);
    const remainingMinutes = totalMinutes % 60;

    // Get unique artists from weekly listening
    const weeklyArtists = new Map();
    weeklyTracks.forEach(item => {
      item.track.artists.forEach(artist => {
        weeklyArtists.set(artist.id, artist.name);
      });
    });

    // Get genres from top artists
    const topGenres = [];
    topArtistsShort.body.items.forEach(artist => {
      if (artist.genres) {
        topGenres.push(...artist.genres);
      }
    });

    // Count genre occurrences
    const genreCounts = {};
    topGenres.forEach(genre => {
      genreCounts[genre] = (genreCounts[genre] || 0) + 1;
    });

    // Get top 5 genres
    const sortedGenres = Object.entries(genreCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([genre]) => genre);

    // Prepare response data
    const wrappedData = {
      user: {
        displayName: userData.body.display_name,
        profileImage: userData.body.images?.[0]?.url || null
      },
      period: 'Last 7 Days',
      stats: {
        totalTracks: weeklyTracks.length,
        totalListeningTime: `${totalHours}h ${remainingMinutes}m`,
        uniqueArtists: weeklyArtists.size,
        topGenres: sortedGenres
      },
      topTracks: topTracksShort.body.items.map((track, index) => ({
        rank: index + 1,
        name: track.name,
        artist: track.artists.map(a => a.name).join(', '),
        album: track.album.name,
        imageUrl: track.album.images[0]?.url,
        previewUrl: track.preview_url,
        externalUrl: track.external_urls.spotify
      })),
      topArtists: topArtistsShort.body.items.map((artist, index) => ({
        rank: index + 1,
        name: artist.name,
        imageUrl: artist.images[0]?.url,
        genres: artist.genres.slice(0, 3),
        popularity: artist.popularity,
        externalUrl: artist.external_urls.spotify
      }))
    };

    res.json(wrappedData);
  } catch (error) {
    console.error('Error fetching wrapped data:', error);
    res.status(500).json({ error: 'Failed to fetch data' });
  }
});

// Route: Subscribe to weekly emails
app.post('/api/subscribe', async (req, res) => {
  const { userId, email } = req.body;

  if (!userId || !email) {
    return res.status(400).json({ error: 'Missing userId or email' });
  }

  if (!userTokens.has(userId)) {
    return res.status(401).json({ error: 'User not authenticated' });
  }

  try {
    const tokens = userTokens.get(userId);

    // Save user to database with email and tokens
    await userDb.saveUser({
      spotifyUserId: userId,
      email: email,
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      expiresAt: tokens.expiresAt
    });

    res.json({ success: true, message: 'Successfully subscribed to weekly emails' });
  } catch (error) {
    console.error('Error subscribing user:', error);
    res.status(500).json({ error: 'Failed to subscribe' });
  }
});

// Route: Logout
app.get('/logout', (req, res) => {
  const { userId } = req.query;
  if (userId) {
    userTokens.delete(userId);
  }
  res.redirect('/');
});

const server = app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
  console.log('Make sure to set up your .env file with Spotify credentials');
  console.log('Client ID:', process.env.SPOTIFY_CLIENT_ID ? 'Loaded' : 'MISSING');
});

server.on('error', (error) => {
  if (error.code === 'EADDRINUSE') {
    console.error(`Port ${PORT} is already in use. Please close other instances or use a different port.`);
  } else {
    console.error('Server error:', error);
  }
  process.exit(1);
});

process.on('uncaughtException', (error) => {
  console.error('Uncaught exception:', error);
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled rejection at:', promise, 'reason:', reason);
});
