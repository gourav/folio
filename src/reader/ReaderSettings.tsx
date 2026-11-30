import type { FontId, Settings, ThemeId } from '../db/types'
import { FONT_IDS, FONTS, SIZE_STEPS, THEME_IDS, THEMES, clampSizeStep } from './themes'

interface Props {
  settings: Settings
  onChange: (changes: Partial<Omit<Settings, 'id'>>) => void
}

export function ReaderSettings({ settings, onChange }: Props) {
  const lastStep = SIZE_STEPS.length - 1
  return (
    <div className="settings" role="dialog" aria-label="Reader settings">
      <section>
        <h2>Theme</h2>
        <div className="swatches" role="radiogroup" aria-label="Theme">
          {THEME_IDS.map((id: ThemeId) => (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={settings.themeId === id}
              aria-label={THEMES[id].label}
              className="swatch"
              style={{ background: THEMES[id].bg, color: THEMES[id].fg }}
              onClick={() => onChange({ themeId: id })}
            >
              Aa
            </button>
          ))}
        </div>
      </section>

      <section>
        <h2>Font</h2>
        <div className="segmented" role="radiogroup" aria-label="Font">
          {FONT_IDS.map((id: FontId) => (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={settings.fontId === id}
              style={{ fontFamily: FONTS[id].family }}
              onClick={() => onChange({ fontId: id })}
            >
              {FONTS[id].label}
            </button>
          ))}
        </div>
      </section>

      <section>
        <h2>Size</h2>
        <div className="stepper">
          <button
            type="button"
            aria-label="Smaller text"
            disabled={settings.sizeStep <= 0}
            onClick={() => onChange({ sizeStep: clampSizeStep(settings.sizeStep - 1) })}
          >
            <span style={{ fontSize: 14 }}>A</span>
          </button>
          <output aria-label="Text size">{SIZE_STEPS[clampSizeStep(settings.sizeStep)]}px</output>
          <button
            type="button"
            aria-label="Larger text"
            disabled={settings.sizeStep >= lastStep}
            onClick={() => onChange({ sizeStep: clampSizeStep(settings.sizeStep + 1) })}
          >
            <span style={{ fontSize: 22 }}>A</span>
          </button>
        </div>
      </section>

      <section>
        <h2>Columns</h2>
        <div className="segmented" role="radiogroup" aria-label="Columns">
          {([1, 2] as const).map((n) => (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={settings.columns === n}
              onClick={() => onChange({ columns: n })}
            >
              {n === 1 ? 'One' : 'Two'}
            </button>
          ))}
        </div>
      </section>
    </div>
  )
}
