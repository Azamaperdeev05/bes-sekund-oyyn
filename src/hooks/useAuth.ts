import { useEffect, useState } from 'react';
import { ensureAnonymousAuth, isFirebaseConfigured } from '../lib/firebase';

interface AuthState {
  uid: string | null;
  loading: boolean;
  error: string | null;
}

export function useAuth(): AuthState {
  const [state, setState] = useState<AuthState>({
    uid: null,
    loading: isFirebaseConfigured,
    error: null,
  });

  useEffect(() => {
    if (!isFirebaseConfigured) {
      setState({
        uid: null,
        loading: false,
        error: 'Firebase конфигурациясы табылмады (.env айнымалыларын тексеріңіз).',
      });
      return;
    }

    let cancelled = false;
    ensureAnonymousAuth()
      .then((user) => {
        if (!cancelled) {
          setState({ uid: user.uid, loading: false, error: null });
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          const message =
            err instanceof Error ? err.message : 'Анонимді авторизация сәтсіз аяқталды.';
          setState({ uid: null, loading: false, error: message });
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  return state;
}
