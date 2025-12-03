# Email Setup Guide

This guide will help you set up email functionality for automatic weekly wrapped deliveries.

## Gmail Setup (Recommended)

### 1. Enable 2-Factor Authentication

1. Go to your [Google Account Security Settings](https://myaccount.google.com/security)
2. Enable "2-Step Verification" if not already enabled

### 2. Generate an App Password

1. Go to [App Passwords](https://myaccount.google.com/apppasswords)
2. Select app: **Mail**
3. Select device: **Other (Custom name)**
4. Enter name: **Weekly Spotify Wrapped**
5. Click **Generate**
6. Copy the 16-character password (remove spaces)

### 3. Update .env File

Add your email credentials to the `.env` file:

```env
EMAIL_USER=your.email@gmail.com
EMAIL_PASSWORD=abcdefghijklmnop
```

Replace with your actual Gmail address and the app password you generated.

## Testing the Email Feature

### Test Subscription

1. Run the server: `node server.js`
2. Open http://localhost:3000
3. Login with Spotify
4. Enter your email address in the subscription form
5. Click "Subscribe"

### Test Email Sending (Manual)

You can manually trigger a test email by adding this route to server.js temporarily:

```javascript
app.get('/test-email', async (req, res) => {
  const { sendWeeklyWrappedEmails } = require('./scheduler');
  await sendWeeklyWrappedEmails();
  res.send('Check your console and email!');
});
```

Then visit http://localhost:3000/test-email

## Scheduled Email Delivery

Emails are automatically sent every **Saturday at 2:00 PM** (14:00).

### Customize the Schedule

Edit `scheduler.js` line 148:

```javascript
// Current: Every Saturday at 2 PM
cron.schedule('0 14 * * 6', () => {
  sendWeeklyWrappedEmails();
});

// Examples:
// Every day at 9 AM: '0 9 * * *'
// Every Monday at 8 AM: '0 8 * * 1'
// Every hour: '0 * * * *'
```

### Cron Format

```
* * * * *
│ │ │ │ │
│ │ │ │ └─── Day of week (0-7, Sunday = 0 or 7)
│ │ │ └───── Month (1-12)
│ │ └─────── Day of month (1-31)
│ └───────── Hour (0-23)
└─────────── Minute (0-59)
```

### Change Timezone

Edit `scheduler.js` line 150:

```javascript
cron.schedule('0 14 * * 6', () => {
  sendWeeklyWrappedEmails();
}, {
  timezone: "Europe/Lisbon"  // Change to your timezone
});
```

Common timezones:
- `"America/New_York"`
- `"America/Los_Angeles"`
- `"Europe/London"`
- `"Asia/Tokyo"`

## Alternative Email Services

### SendGrid

1. Sign up at [SendGrid](https://sendgrid.com/)
2. Get your API key
3. Update `emailService.js`:

```javascript
const nodemailer = require('nodemailer');
const sendgridTransport = require('nodemailer-sendgrid-transport');

const createTransporter = () => {
  return nodemailer.createTransporter(sendgridTransport({
    auth: {
      api_key: process.env.SENDGRID_API_KEY
    }
  }));
};
```

### Outlook/Hotmail

Update `emailService.js`:

```javascript
const createTransporter = () => {
  return nodemailer.createTransporter({
    service: 'hotmail',
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASSWORD
    }
  });
};
```

## Troubleshooting

### Emails Not Sending

1. **Check credentials**: Verify EMAIL_USER and EMAIL_PASSWORD in `.env`
2. **Check console logs**: Look for error messages when the server starts
3. **Gmail security**: Make sure you're using an App Password, not your regular password
4. **Firewall**: Ensure port 587 (SMTP) isn't blocked

### Test with Console Output

Add logging to `emailService.js`:

```javascript
const sendWrappedEmail = async (email, wrappedData) => {
  console.log('Attempting to send email to:', email);
  console.log('Using EMAIL_USER:', process.env.EMAIL_USER);
  // ... rest of function
};
```

### Database Issues

If users aren't being saved:

```bash
# Check if database exists
ls users.db

# Delete and recreate
rm users.db
node server.js  # Will create fresh database
```

## Production Deployment

For production:

1. **Use a database service** like PostgreSQL instead of SQLite
2. **Use environment variables** on your hosting platform
3. **Keep server running** using PM2 or similar:
   ```bash
   npm install -g pm2
   pm2 start server.js --name spotify-wrapped
   pm2 save
   ```
4. **Monitor logs**:
   ```bash
   pm2 logs spotify-wrapped
   ```

## Security Best Practices

- ✅ Never commit `.env` file to git
- ✅ Use App Passwords, not account passwords
- ✅ Limit email rate (currently 2 seconds between emails)
- ✅ Store tokens encrypted in production
- ✅ Implement unsubscribe functionality
- ✅ Add email validation
