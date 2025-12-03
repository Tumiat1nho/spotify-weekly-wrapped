const nodemailer = require('nodemailer');

// Create email transporter
// For development, you can use a service like Gmail, SendGrid, or Ethereal
const createTransporter = () => {
  return nodemailer.createTransporter({
    service: 'gmail', // You can change this to other services
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASSWORD
    }
  });
};

// Generate HTML email template
const generateEmailHTML = (wrappedData) => {
  const { user, stats, topTracks, topArtists } = wrappedData;

  return `
    <!DOCTYPE html>
    <html>
    <head>
      <style>
        body {
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif;
          background: linear-gradient(135deg, #1DB954 0%, #191414 100%);
          margin: 0;
          padding: 20px;
        }
        .container {
          max-width: 600px;
          margin: 0 auto;
          background: white;
          border-radius: 20px;
          overflow: hidden;
          box-shadow: 0 8px 32px rgba(0,0,0,0.3);
        }
        .header {
          background: linear-gradient(135deg, #1DB954 0%, #1ed760 100%);
          padding: 40px 20px;
          text-align: center;
          color: white;
        }
        .header h1 {
          margin: 0;
          font-size: 32px;
          font-weight: 900;
        }
        .content {
          padding: 30px;
        }
        .stats-grid {
          display: grid;
          grid-template-columns: repeat(2, 1fr);
          gap: 15px;
          margin-bottom: 30px;
        }
        .stat-card {
          background: #f8f8f8;
          padding: 20px;
          border-radius: 12px;
          text-align: center;
        }
        .stat-value {
          font-size: 24px;
          font-weight: bold;
          color: #1DB954;
          margin: 10px 0;
        }
        .stat-label {
          color: #666;
          font-size: 12px;
          text-transform: uppercase;
          letter-spacing: 1px;
        }
        .section-title {
          font-size: 24px;
          font-weight: bold;
          margin: 30px 0 20px;
          color: #1DB954;
        }
        .track-item, .artist-item {
          display: flex;
          align-items: center;
          padding: 15px;
          background: #f8f8f8;
          border-radius: 8px;
          margin-bottom: 10px;
        }
        .rank {
          font-size: 20px;
          font-weight: bold;
          color: #1DB954;
          margin-right: 15px;
          min-width: 30px;
        }
        .track-image, .artist-image {
          width: 50px;
          height: 50px;
          border-radius: 4px;
          margin-right: 15px;
          object-fit: cover;
        }
        .artist-image {
          border-radius: 50%;
        }
        .info {
          flex: 1;
        }
        .name {
          font-weight: 600;
          margin-bottom: 5px;
        }
        .artist {
          color: #666;
          font-size: 14px;
        }
        .genres {
          display: flex;
          flex-wrap: wrap;
          gap: 5px;
          margin-top: 20px;
        }
        .genre-tag {
          background: #1DB954;
          color: white;
          padding: 6px 12px;
          border-radius: 12px;
          font-size: 12px;
        }
        .footer {
          text-align: center;
          padding: 20px;
          color: #666;
          font-size: 12px;
        }
        .button {
          display: inline-block;
          background: #1DB954;
          color: white;
          padding: 12px 30px;
          border-radius: 25px;
          text-decoration: none;
          margin: 20px 0;
          font-weight: bold;
        }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1>🎵 Your Weekly Wrapped</h1>
          <p style="margin: 10px 0 0 0; opacity: 0.9;">${wrappedData.period}</p>
        </div>

        <div class="content">
          <p style="font-size: 18px; margin-bottom: 20px;">Hey ${user.displayName}! Here's your music summary for this week:</p>

          <div class="stats-grid">
            <div class="stat-card">
              <div class="stat-label">Tracks Played</div>
              <div class="stat-value">${stats.totalTracks}</div>
            </div>
            <div class="stat-card">
              <div class="stat-label">Listening Time</div>
              <div class="stat-value">${stats.totalListeningTime}</div>
            </div>
            <div class="stat-card">
              <div class="stat-label">Unique Artists</div>
              <div class="stat-value">${stats.uniqueArtists}</div>
            </div>
            <div class="stat-card">
              <div class="stat-label">Top Genres</div>
              <div class="stat-value">${stats.topGenres.length}</div>
            </div>
          </div>

          ${stats.topGenres.length > 0 ? `
            <div class="genres">
              ${stats.topGenres.map(genre => `<span class="genre-tag">${genre}</span>`).join('')}
            </div>
          ` : ''}

          <h2 class="section-title">Top 5 Tracks</h2>
          ${topTracks.slice(0, 5).map(track => `
            <div class="track-item">
              <div class="rank">${track.rank}</div>
              <img src="${track.imageUrl}" alt="${track.name}" class="track-image">
              <div class="info">
                <div class="name">${track.name}</div>
                <div class="artist">${track.artist}</div>
              </div>
            </div>
          `).join('')}

          <h2 class="section-title">Top 5 Artists</h2>
          ${topArtists.slice(0, 5).map(artist => `
            <div class="artist-item">
              <div class="rank">${artist.rank}</div>
              <img src="${artist.imageUrl}" alt="${artist.name}" class="artist-image">
              <div class="info">
                <div class="name">${artist.name}</div>
                <div class="artist">${artist.genres.slice(0, 2).join(', ')}</div>
              </div>
            </div>
          `).join('')}

          <center>
            <a href="http://localhost:3000" class="button">View Full Wrapped</a>
          </center>
        </div>

        <div class="footer">
          <p>You're receiving this because you subscribed to Weekly Spotify Wrapped.</p>
          <p>To unsubscribe, visit your dashboard and click "Unsubscribe".</p>
        </div>
      </div>
    </body>
    </html>
  `;
};

// Send wrapped email
const sendWrappedEmail = async (email, wrappedData) => {
  try {
    const transporter = createTransporter();
    const htmlContent = generateEmailHTML(wrappedData);

    const mailOptions = {
      from: `"Weekly Spotify Wrapped" <${process.env.EMAIL_USER}>`,
      to: email,
      subject: `🎵 Your Weekly Wrapped - ${wrappedData.period}`,
      html: htmlContent
    };

    const info = await transporter.sendMail(mailOptions);
    console.log(`Email sent to ${email}:`, info.messageId);
    return true;
  } catch (error) {
    console.error(`Error sending email to ${email}:`, error);
    return false;
  }
};

module.exports = { sendWrappedEmail };
