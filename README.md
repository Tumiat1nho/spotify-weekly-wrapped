# Weekly Spotify Wrapped

A web application that shows your weekly Spotify listening statistics, including top tracks, top artists, listening time, and favorite genres.

## Features

- **OAuth Authentication** with Spotify
- **Top Tracks** - Your most played songs from the last 4 weeks
- **Top Artists** - Your favorite artists with their genres
- **Listening Stats** - Total tracks played, listening time, and unique artists
- **Top Genres** - Your most listened-to genres
- **Beautiful UI** - Spotify-inspired design with smooth animations
- **Email Subscriptions** - Get your weekly wrapped delivered to your inbox every Saturday at 2 PM
- **Automated Scheduler** - Automatic email delivery using cron jobs

## Prerequisites

- Node.js (v14 or higher)
- A Spotify account
- Spotify Developer credentials

## Setup Instructions

### 1. Create a Spotify App

1. Go to [Spotify Developer Dashboard](https://developer.spotify.com/dashboard)
2. Log in with your Spotify account
3. Click "Create app"
4. Fill in the details:
   - **App name**: Weekly Spotify Wrapped
   - **App description**: Personal weekly music statistics
   - **Redirect URI**: `http://localhost:3000/callback`
   - **Which API/SDKs are you planning to use**: Web API
5. Accept the terms and click "Save"
6. Note your **Client ID** and **Client Secret**

### 2. Configure the Application

1. Clone or download this project
2. Navigate to the project directory:
   ```bash
   cd spotify-weekly-wrapped
   ```

3. Copy the `.env.example` file to `.env`:
   ```bash
   cp .env.example .env
   ```

4. Edit `.env` and add your Spotify credentials and email settings:
   ```env
   SPOTIFY_CLIENT_ID=your_client_id_here
   SPOTIFY_CLIENT_SECRET=your_client_secret_here
   REDIRECT_URI=http://localhost:3000/callback
   PORT=3000

   # Email Configuration (for weekly email feature)
   EMAIL_USER=your_email@gmail.com
   EMAIL_PASSWORD=your_app_password_here
   ```

   **Email Setup (Gmail):**
   - Enable 2-Factor Authentication on your Google account
   - Generate an App Password: https://myaccount.google.com/apppasswords
   - Use the App Password (not your regular password) in the `.env` file

### 3. Install Dependencies

```bash
npm install
```

### 4. Run the Application

```bash
npm start
```

The application will start at `http://localhost:3000`

## Usage

1. Open your browser and go to `http://localhost:3000`
2. Click "Login with Spotify"
3. Authorize the application
4. View your weekly wrapped statistics!
5. **Optional:** Enter your email address to subscribe to weekly email updates
   - You'll receive your wrapped stats every Saturday at 2 PM automatically
   - Emails include your top 5 tracks, top 5 artists, and listening stats

## API Endpoints

- `GET /` - Landing page
- `GET /login` - Initiates Spotify OAuth flow
- `GET /callback` - OAuth callback handler
- `GET /api/weekly-wrapped?userId={userId}` - Fetches user's weekly statistics
- `POST /api/subscribe` - Subscribe to weekly email updates
- `GET /logout?userId={userId}` - Logs out the user

## Scheduled Jobs

- **Weekly Email Delivery**: Every Saturday at 2 PM (configurable in [scheduler.js](scheduler.js:148))
  - Automatically sends wrapped emails to all subscribed users
  - Refreshes Spotify tokens if expired
  - Includes retry logic and rate limiting

## Data Collected

The app uses the following Spotify API endpoints:
- **Top Tracks** (short_term: last 4 weeks)
- **Top Artists** (short_term: last 4 weeks)
- **Recently Played** (last 50 tracks)
- **User Profile** (display name and profile image)

## OAuth Scopes Required

- `user-top-read` - Access user's top tracks and artists
- `user-read-recently-played` - Access recently played tracks
- `user-read-private` - Access user profile data
- `user-read-email` - Access user email (optional)

## Technologies Used

- **Backend**: Node.js, Express
- **Spotify API**: spotify-web-api-node
- **Frontend**: Vanilla JavaScript, HTML, CSS
- **Environment Variables**: dotenv

## Development Mode Limitations

- The app is limited to **25 test users** in development mode
- For public release, apply for Extended Quota Mode on Spotify Developer Dashboard

## Security Notes

- Never commit your `.env` file
- Keep your Client Secret private
- In production, use a proper database for token storage
- Implement proper session management for production use

## Future Enhancements

- Add more time ranges (6 months, all time)
- Export wrapped data as an image
- Compare weeks over time
- Add playlist generation based on top tracks
- Social sharing features

## License

ISC
