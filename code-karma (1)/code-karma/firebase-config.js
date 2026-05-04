const firebaseConfig = {
  apiKey: "AIzaSyDv__tqe09k_e9cjua3wSv8otPpmocZSNg",
  authDomain: "codekarma-290f4.firebaseapp.com",
  projectId: "codekarma-290f4",
  storageBucket: "codekarma-290f4.firebasestorage.app",
  messagingSenderId: "83688999893",
  appId: "1:83688999893:web:aa80a3c4a82672b3fccb5c",
  measurementId: "G-GVYQTJPM2E"
};

firebase.initializeApp(firebaseConfig);
const auth = firebase.auth();
const db   = firebase.firestore();