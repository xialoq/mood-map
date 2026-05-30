const express = require('express');
const session = require('express-session');
const passport = require('passport');
const GoogleStrategy = require('passport-google-oauth20').Strategy;
const fs = require('fs');
const path = require('path');
const cron = require('node-cron');

const app = express();
const PORT = process.env.PORT || 3000;

const DB = path.join(__dirname, 'moods.json');

app.use(express.json());
app.use(express.static(__dirname));

app.use(session({
  secret: 'secret_key',
  resave: false,
  saveUninitialized: false
}));

app.use(passport.initialize());
app.use(passport.session());

passport.use(new GoogleStrategy({
  clientID: 'YOUR_GOOGLE_CLIENT_ID',
  clientSecret: 'YOUR_GOOGLE_CLIENT_SECRET',
  callbackURL: '/auth/google/callback'
},
(accessToken, refreshToken, profile, done) => {
  return done(null, profile);
}));

passport.serializeUser((user, done) => done(null, user));
passport.deserializeUser((obj, done) => done(null, obj));

app.get('/auth/google',
  passport.authenticate('google', { scope: ['profile', 'email'] })
);

app.get('/auth/google/callback',
  passport.authenticate('google', {
    failureRedirect: '/'
  }),
  (req, res) => res.redirect('/')
);

app.get('/me', (req, res) => {
  res.json(req.user || null);
});


if (!fs.existsSync(DB)) fs.writeFileSync(DB, '[]');

let moods = JSON.parse(fs.readFileSync(DB));

app.post('/add', (req, res) => {
  if (!req.user) return res.status(401).json({ error: 'login required' });

  const mood = {
    id: Date.now(),
    user: req.user.displayName,
    avatar: req.user.photos?.[0]?.value,
    lat: req.body.lat,
    lng: req.body.lng,
    mood: req.body.mood,
    text: req.body.text,
    likes: [],
    comments: [],
    time: Date.now()
  };

  moods.push(mood);
  fs.writeFileSync(DB, JSON.stringify(moods, null, 2));

  res.json({ ok: true });
});

app.get('/moods', (req, res) => {
  res.json(moods);
});

app.post('/like', (req, res) => {
  const m = moods.find(x => x.id == req.body.id);
  if (!m) return res.json({ error: 'not found' });

  if (!m.likes.includes(req.user?.id)) {
    m.likes.push(req.user?.id);
  }

  fs.writeFileSync(DB, JSON.stringify(moods, null, 2));
  res.json({ ok: true });
});

app.post('/comment', (req, res) => {
  const m = moods.find(x => x.id == req.body.id);
  if (!m) return res.json({ error: 'not found' });

  m.comments.push({
    user: req.user?.displayName,
    text: req.body.text,
    time: Date.now()
  });

  fs.writeFileSync(DB, JSON.stringify(moods, null, 2));
  res.json({ ok: true });
});

cron.schedule('* * * * *', () => {
  const now = Date.now();
  moods = moods.filter(m => now - m.time < 24 * 60 * 60 * 1000);

  fs.writeFileSync(DB, JSON.stringify(moods, null, 2));
});

app.listen(PORT, () => {
  console.log('Server running on', PORT);
});