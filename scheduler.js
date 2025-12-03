const cron = require('node-cron');
const SpotifyWebApi = require('spotify-web-api-node');
const { userDb } = require('./database');
const { sendWrappedEmail } = require('./emailService');

// Create Spotify API instance
const createSpotifyApi = () => {
  return new SpotifyWebApi({
    clientId: process.env.SPOTIFY_CLIENT_ID,
    clientSecret: process.env.SPOTIFY_CLIENT_SECRET
  });
};

// Fetch wrapped data for a user
const fetchUserWrappedData = async (user) => {
  const spotifyApi = createSpotifyApi();

  try {
    // Check if token expired and refresh if needed
    const now = Date.now();
    if (now >= user.token_expires_at) {
      spotifyApi.setRefreshToken(user.refresh_token);
      const data = await spotifyApi.refreshAccessToken();
      const newAccessToken = data.body.access_token;
      const newExpiresAt = now + data.body.expires_in * 1000;

      // Update tokens in database
      await userDb.updateTokens(user.spotify_user_id, newAccessToken, newExpiresAt);
      spotifyApi.setAccessToken(newAccessToken);
    } else {
      spotifyApi.setAccessToken(user.access_token);
    }

    // Fetch data in parallel
    const [topTracksShort, topArtistsShort, recentlyPlayed] = await Promise.all([
      spotifyApi.getMyTopTracks({ time_range: 'short_term', limit: 10 }),
      spotifyApi.getMyTopArtists({ time_range: 'short_term', limit: 10 }),
      spotifyApi.getMyRecentlyPlayedTracks({ limit: 50 })
    ]);

    // Process recently played tracks to get weekly stats
    const weekAgo = Date.now() - (7 * 24 * 60 * 60 * 1000);
    const weeklyTracks = recentlyPlayed.body.items.filter(item =>
      new Date(item.played_at).getTime() >= weekAgo
    );

    // Calculate total listening time
    const totalMinutes = weeklyTracks.length * 3;
    const totalHours = Math.floor(totalMinutes / 60);
    const remainingMinutes = totalMinutes % 60;

    // Get unique artists
    const weeklyArtists = new Map();
    weeklyTracks.forEach(item => {
      item.track.artists.forEach(artist => {
        weeklyArtists.set(artist.id, artist.name);
      });
    });

    // Get genres
    const topGenres = [];
    topArtistsShort.body.items.forEach(artist => {
      if (artist.genres) {
        topGenres.push(...artist.genres);
      }
    });

    const genreCounts = {};
    topGenres.forEach(genre => {
      genreCounts[genre] = (genreCounts[genre] || 0) + 1;
    });

    const sortedGenres = Object.entries(genreCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([genre]) => genre);

    return {
      user: {
        displayName: user.spotify_user_id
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
        imageUrl: track.album.images[0]?.url,
        externalUrl: track.external_urls.spotify
      })),
      topArtists: topArtistsShort.body.items.map((artist, index) => ({
        rank: index + 1,
        name: artist.name,
        imageUrl: artist.images[0]?.url,
        genres: artist.genres.slice(0, 3),
        externalUrl: artist.external_urls.spotify
      }))
    };
  } catch (error) {
    console.error(`Error fetching data for user ${user.spotify_user_id}:`, error);
    return null;
  }
};

// Send weekly wrapped emails to all subscribed users
const sendWeeklyWrappedEmails = async () => {
  console.log('Starting weekly wrapped email job...');

  try {
    const users = await userDb.getAllUsers();
    console.log(`Found ${users.length} subscribed users`);

    for (const user of users) {
      console.log(`Processing user: ${user.email}`);

      const wrappedData = await fetchUserWrappedData(user);

      if (wrappedData) {
        const success = await sendWrappedEmail(user.email, wrappedData);
        if (success) {
          console.log(`✓ Email sent to ${user.email}`);
        } else {
          console.error(`✗ Failed to send email to ${user.email}`);
        }
      } else {
        console.error(`✗ Failed to fetch data for ${user.email}`);
      }

      // Add delay between emails to avoid rate limiting
      await new Promise(resolve => setTimeout(resolve, 2000));
    }

    console.log('Weekly wrapped email job completed');
  } catch (error) {
    console.error('Error in weekly wrapped email job:', error);
  }
};

// Schedule job for every Saturday at 2 PM
const initScheduler = () => {
  // Cron format: '0 14 * * 6' = At 14:00 (2 PM) on Saturday
  cron.schedule('0 14 * * 6', () => {
    console.log('Running scheduled weekly wrapped email job (Saturday 2 PM)');
    sendWeeklyWrappedEmails();
  }, {
    timezone: "Europe/Lisbon" // Change to your timezone
  });

  console.log('Scheduler initialized: Weekly emails will be sent every Saturday at 2 PM');
};

module.exports = { initScheduler, sendWeeklyWrappedEmails };
