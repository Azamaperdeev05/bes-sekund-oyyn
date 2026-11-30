import { BookOpen, CloseCircle } from 'reicon-react';
import { ROUND_META } from '../data/questions';

interface RulesOverlayProps {
  open: boolean;
  onClose: () => void;
}

export function RulesOverlay({ open, onClose }: RulesOverlayProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0d0d0d]/40 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="max-w-2xl w-full max-h-[88vh] overflow-y-auto rounded-2xl bg-white border border-[#e6e6e6] shadow-lg p-6 space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 pb-3 border-b border-[#e6e6e6]">
          <div className="flex items-center gap-2">
            <BookOpen size={18} className="text-[#0d0d0d]" />
            <h2 className="text-lg font-semibold text-[#0d0d0d]">
              «5 секунд» ойынының толық ережесі
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full hover:bg-[#ececec] inline-flex items-center justify-center text-[#676767] hover:text-[#0d0d0d] cursor-pointer"
            aria-label="Ережені жабу"
          >
            <CloseCircle size={18} />
          </button>
        </div>

        <div className="space-y-3">
          {([1, 2, 3] as const).map((r) => {
            const meta = ROUND_META[r];
            return (
              <div key={r} className="rounded-xl bg-[#f4f4f4] p-4 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-[#0d0d0d]">
                    {r}-раунд: {meta.title}
                  </span>
                  <div className="flex items-center gap-1.5 text-xs">
                    <span className="rounded-full bg-white border border-[#e6e6e6] px-2.5 py-0.5 font-mono-code font-semibold text-[#0d0d0d]">
                      {meta.durationSec} сек
                    </span>
                    {meta.wordLimit && (
                      <span className="rounded-full bg-[#e8f3fe] px-2.5 py-0.5 font-semibold text-[#0c274a]">
                        макс. {meta.wordLimit} сөз
                      </span>
                    )}
                    {meta.multiplier > 1 && (
                      <span className="rounded-full bg-[#ab68ff]/15 px-2.5 py-0.5 font-semibold text-[#0d0d0d]">
                        x{meta.multiplier}
                      </span>
                    )}
                  </div>
                </div>
                <ul className="space-y-1 text-xs text-[#424242] list-disc list-inside">
                  {meta.howToPlay.map((line, i) => (
                    <li key={i}>{line}</li>
                  ))}
                </ul>
                <div className="pt-1 text-xs font-semibold text-[#10a37f]">
                  {meta.scoringRule}
                </div>
              </div>
            );
          })}
        </div>

        <div className="rounded-xl bg-[#e8f3fe] p-4 text-xs text-[#0c274a] space-y-1">
          <div className="font-semibold">Автоматты өту және 2 ойыншы режимі:</div>
          <p>
            Барлық ойыншы жауап бергенде немесе таймер біткенде жауаптар мен келесі сұрақ
            автоматты түрде ашылады (жүргізуші кез келген сәтте кідірте алады). Егер дәл 2
            ойыншы ойнаса, 1–5 жұлдызды бағалау режимі іске қосылады.
          </p>
        </div>
      </div>
    </div>
  );
}
