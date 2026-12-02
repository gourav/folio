import type { FontId, ReadingFlow, Settings, ThemeId, Typography } from '../db/types'
import { MAX_TEXT_WIDTH, MIN_TEXT_WIDTH, TEXT_WIDTH_STEP } from './layout'
import { FONT_IDS, FONTS, SIZE_STEPS, THEME_IDS, THEMES, clampSizeStep } from './themes'
import {
  LINE_HEIGHT_STEPS,
  PARAGRAPH_SPACING_STEPS,
  hasTypographyOverrides,
  stepFrom,
} from './typography'

interface Props {
  settings: Settings
  typography: Typography
  flow: ReadingFlow
  onFlowChange: (flow: ReadingFlow) => void
  onChange: (changes: Partial<Omit<Settings, 'id'>>) => void
  onTypographyChange: (changes: Partial<Typography>) => void
  onTypographyReset: () => void
}

export function ReaderSettings({
  settings,
  typography,
  flow,
  onFlowChange,
  onChange,
  onTypographyChange,
  onTypographyReset,
}: Props) {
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
              disabled={flow === 'scrolled'}
              onClick={() => onChange({ columns: n })}
            >
              {n === 1 ? 'One' : 'Two'}
            </button>
          ))}
        </div>
      </section>

      <section>
        <h2>Margins</h2>
        <div className="width-row">
          <span>Text width</span>
          <output aria-label="Text width value">{settings.textWidth}%</output>
        </div>
        <input
          type="range"
          className="width-slider"
          aria-label="Text width"
          min={MIN_TEXT_WIDTH}
          max={MAX_TEXT_WIDTH}
          step={TEXT_WIDTH_STEP}
          value={settings.textWidth}
          onChange={(e) => onChange({ textWidth: Number(e.target.value) })}
        />
        <div className="width-scale" aria-hidden="true">
          <span>Wide margins</span>
          <span>Narrow</span>
        </div>
      </section>

      <section className="settings__book">
        <h2>This book</h2>
        <div className="segmented" role="radiogroup" aria-label="Layout">
          {(['paginated', 'scrolled'] as const).map((id) => (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={flow === id}
              onClick={() => onFlowChange(id)}
            >
              {id === 'paginated' ? 'Pages' : 'Scroll'}
            </button>
          ))}
        </div>
        <StepRow
          label="Line height"
          value={typography.lineHeight}
          format={(v) => v.toFixed(1)}
          steps={LINE_HEIGHT_STEPS}
          onChange={(lineHeight) => onTypographyChange({ lineHeight })}
        />
        <StepRow
          label="Paragraph spacing"
          value={typography.paragraphSpacing}
          format={(v) => `${v}em`}
          steps={PARAGRAPH_SPACING_STEPS}
          onChange={(paragraphSpacing) => onTypographyChange({ paragraphSpacing })}
        />
        <button
          type="button"
          className="link-button"
          disabled={!hasTypographyOverrides({ typography })}
          onClick={onTypographyReset}
        >
          Reset to defaults
        </button>
      </section>
    </div>
  )
}

interface StepRowProps {
  label: string
  value: number
  steps: number[]
  format: (value: number) => string
  onChange: (value: number) => void
}

function StepRow({ label, value, steps, format, onChange }: StepRowProps) {
  const less = stepFrom(steps, value, -1)
  const more = stepFrom(steps, value, 1)
  return (
    <div className="step-row">
      <span>{label}</span>
      <div className="stepper stepper--compact">
        <button type="button" aria-label={`Decrease ${label.toLowerCase()}`} disabled={less === value} onClick={() => onChange(less)}>
          &minus;
        </button>
        <output aria-label={label}>{format(value)}</output>
        <button type="button" aria-label={`Increase ${label.toLowerCase()}`} disabled={more === value} onClick={() => onChange(more)}>
          +
        </button>
      </div>
    </div>
  )
}
