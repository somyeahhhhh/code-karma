# 🔥 Code Karma — Peer Code Review Platform
link: https://codekarma-290f4.web.app

> Submit code. Review others. Earn Karma. Grow together.

Code Karma is a web-based peer code review platform where developers submit their code for feedback, review others' work, and earn karma points for meaningful contributions. Built with vanilla HTML, CSS, JavaScript, and Firebase.

---

## ✨ Features

- 🔐 **User Authentication** — Register & login with email/password via Firebase Auth
- 📤 **Code Submission** — Submit code snippets with language tags and description
- 🔍 **Peer Review** — Review other developers' code and leave structured feedback
- ⭐ **Karma System** — Earn and spend karma points for reviews and submissions
- 📊 **Personal Dashboard** — Track your submissions, reviews, and karma balance
- 🏆 **Karma Leaderboard** — See top contributors across the platform
- 🛡️ **Admin Panel** — Manage users, submissions, and platform activity

---

## 🛠️ Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | HTML5, CSS3, Vanilla JavaScript |
| Auth | Firebase Authentication |
| Database | Firebase Firestore |
| Hosting | (Firebase Hosting / GitHub Pages) |

---

## 📁 Project Structure

```
code-karma/
├── index.html          # Landing page
├── login.html          # Login page
├── register.html       # Registration page
├── dashboard.html      # User dashboard
├── submit.html         # Code submission form
├── review.html         # Peer review page
├── karma.html          # Karma leaderboard
├── admin.html          # Admin panel
├── script.js           # Shared app logic (auth, karma engine, helpers)
├── styles.css          # Global styles
└── firebase-config.js  # Firebase setup (not committed — see below)
```

---

## 🚀 Getting Started

### 1. Clone the repository

```bash
git clone https://github.com/SomyaGupta0501/code-karma.git
cd code-karma
```

### 2. Set up Firebase

1. Go to [Firebase Console](https://console.firebase.google.com)
2. Create a new project → **"Code Karma"**
3. Add a **Web App** (click `</>` icon)
4. Copy your `firebaseConfig` object
5. Create `firebase-config.js` using the template below
6. Enable **Email/Password** authentication
7. Create a **Firestore** database (start in test mode)

### 3. Create `firebase-config.js`

```js
const firebaseConfig = {
  apiKey: "YOUR_API_KEY",
  authDomain: "YOUR_PROJECT_ID.firebaseapp.com",
  projectId: "YOUR_PROJECT_ID",
  storageBucket: "YOUR_PROJECT_ID.appspot.com",
  messagingSenderId: "YOUR_MESSAGING_SENDER_ID",
  appId: "YOUR_APP_ID"
};

firebase.initializeApp(firebaseConfig);

const auth = firebase.auth();
const db = firebase.firestore();
```

### 4. Open the app

Just open `index.html` in your browser — no build step needed!

---

## 🔒 Security Note

`firebase-config.js` is listed in `.gitignore` and **should never be committed** to protect your Firebase credentials.

---

## 🤝 Contributing

Pull requests are welcome! If you find a bug or have a feature suggestion, feel free to open an issue.

---

## 📄 License

This project is open source and available under the [MIT License](LICENSE).

---

<p align="center">Made with ❤️ by <a href="https://github.com/SomyaGupta0501">Somya Gupta</a></p>
