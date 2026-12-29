import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut as firebaseSignOut } from "firebase/auth";
import firebaseConfig from "../../firebase-applet-config.json";

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

export const signInWithGoogle = async () => {
  try {
    const result = await signInWithPopup(auth, googleProvider);
    return result.user;
  } catch (error) {
    console.error("Error signing in with Google", error);
    throw error;
  }
};

export const signOut = async () => {
  try {
    await firebaseSignOut(auth);
  } catch (error) {
    console.error("Error signing out", error);
    throw error;
  }
};

export const getNextOrderNumber = async (): Promise<number> => {
  const today = new Date().toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' });

  try {
    const res = await fetch('/api/order-number', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    });
    if (res.ok) {
      const data = await res.json();
      if (typeof data?.orderNumber === 'number' && data.orderNumber > 0) {
        try {
          localStorage.setItem('nickel_daily_counter', JSON.stringify({ date: today, count: data.orderNumber }));
        } catch {}
        return data.orderNumber;
      }
    }
  } catch {}

  try {
    const raw = localStorage.getItem('nickel_daily_counter');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed.date === today && typeof parsed.count === 'number') {
        const next = parsed.count + 1;
        localStorage.setItem('nickel_daily_counter', JSON.stringify({ date: today, count: next }));
        return next;
      }
    }
    localStorage.setItem('nickel_daily_counter', JSON.stringify({ date: today, count: 1 }));
    return 1;
  } catch {
    return Math.floor(Math.random() * 900) + 100;
  }
};
