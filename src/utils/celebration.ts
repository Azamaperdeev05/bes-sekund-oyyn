import confetti from 'canvas-confetti';
import { studioSound } from './sound';

const CELEBRATION_COLORS = ['#0d0d0d', '#10a37f', '#3a83f7', '#ab68ff', '#f59e0b'];

export function triggerHaptic(pattern: number | number[]): void {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(pattern);
    } catch {
      // Ignore vibration errors on unsupported browsers
    }
  }
}

export function celebratePointsEarned(isExpertPick = false): void {
  studioSound.playReveal();
  triggerHaptic(isExpertPick ? [25, 35, 45] : [18, 25, 25]);

  try {
    void confetti({
      particleCount: isExpertPick ? 55 : 28,
      spread: isExpertPick ? 68 : 48,
      startVelocity: isExpertPick ? 36 : 28,
      origin: { y: 0.7 },
      colors: CELEBRATION_COLORS,
      disableForReducedMotion: true,
    });
  } catch {
    // Ignore confetti errors
  }
}

export function celebrateAwardCeremony(rank: number, hasNomination = false): void {
  studioSound.playPodium();

  if (rank === 1) {
    triggerHaptic([40, 50, 40, 50, 90]);
    const fireSideCannons = (particleCount: number) => {
      try {
        void confetti({
          particleCount,
          angle: 60,
          spread: 55,
          origin: { x: 0, y: 0.72 },
          colors: CELEBRATION_COLORS,
          disableForReducedMotion: true,
        });
        void confetti({
          particleCount,
          angle: 120,
          spread: 55,
          origin: { x: 1, y: 0.72 },
          colors: CELEBRATION_COLORS,
          disableForReducedMotion: true,
        });
      } catch {
        // Ignore confetti errors
      }
    };

    fireSideCannons(38);
    window.setTimeout(() => fireSideCannons(30), 380);
    window.setTimeout(() => fireSideCannons(26), 820);
    return;
  }

  if (rank <= 3 || hasNomination) {
    triggerHaptic([30, 40, 55]);
    try {
      void confetti({
        particleCount: 48,
        spread: 70,
        origin: { y: 0.68 },
        colors: CELEBRATION_COLORS,
        disableForReducedMotion: true,
      });
    } catch {
      // Ignore confetti errors
    }
    return;
  }

  triggerHaptic(25);
}
