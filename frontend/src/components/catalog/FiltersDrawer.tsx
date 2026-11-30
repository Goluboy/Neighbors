import { useEffect, useRef, useState } from 'react'
import type { RentalFormat } from '../../api/types'
import { formatDistance } from '../../utils/format'
import { CheckIcon, CloseIcon } from '../icons'
import {
  DEFAULT_FILTERS,
  MAX_DEPOSIT,
  MAX_PRICE,
  MAX_RADIUS_KM,
  type CatalogFilters,
} from '../../pages/catalog/filters'
import styles from './FiltersDrawer.module.css'

interface FiltersDrawerProps {
  open: boolean
  /** Применённые фильтры — из них собирается черновик при открытии. */
  filters: CatalogFilters
  onApply: (filters: CatalogFilters) => void
  onClose: () => void
}

const DEAL_TYPE_OPTIONS: Array<{ value: RentalFormat; label: string; hint: string }> = [
  { value: 'free', label: 'Бесплатно', hint: 'Просто соседская доброта' },
  { value: 'barter', label: 'Бартер', hint: 'Обмен на что-то взамен' },
  { value: 'money', label: 'Деньги', hint: 'Оплата за день аренды' },
]

/** Значение ползунка расстояния → CatalogFilters.radiusKm (крайнее правое = весь город). */
function radiusFromSlider(sliderValue: number): number | null {
  return sliderValue >= MAX_RADIUS_KM ? null : sliderValue
}

function sliderFromRadius(radiusKm: number | null): number {
  return radiusKm ?? MAX_RADIUS_KM
}

/** Подпись значения расстояния: «1 км», «100 м» или «Весь город». */
function radiusLabel(radiusKm: number | null): string {
  if (radiusKm === null) {
    return 'Весь город'
  }
  return formatDistance(radiusKm * 1000)
}

function priceLabel(min: number, max: number): string {
  if (min === 0 && max >= MAX_PRICE) {
    return 'Любая цена'
  }
  const maxText = max >= MAX_PRICE ? `${MAX_PRICE}+` : String(max)
  return `${min}–${maxText} ₽`
}

function depositLabel(min: number, max: number): string {
  if (min === 0 && max >= MAX_DEPOSIT) {
    return 'Любой залог'
  }
  const maxText = max >= MAX_DEPOSIT ? `${MAX_DEPOSIT}+` : String(max)
  return `${min}–${maxText} ₽`
}

interface DualSliderProps {
  min: number
  max: number
  step: number
  valueMin: number
  valueMax: number
  onChangeMin: (value: number) => void
  onChangeMax: (value: number) => void
  'aria-label-min': string
  'aria-label-max': string
}

/**
 * Двойной слайдер на двух <input type="range">, наложенных друг на друга.
 * Библиотеки не используем — стили в FiltersDrawer.module.css.
 */
function DualSlider({
  min,
  max,
  step,
  valueMin,
  valueMax,
  onChangeMin,
  onChangeMax,
  ...aria
}: DualSliderProps) {
  const toPercent = (value: number) => ((value - min) / (max - min)) * 100
  const leftPercent = toPercent(valueMin)
  const rightPercent = toPercent(valueMax)
  return (
    <div className={styles.slider}>
      <div className={styles.sliderTrack} />
      <div
        className={styles.sliderFill}
        style={{ left: `${leftPercent}%`, right: `${100 - rightPercent}%` }}
      />
      <input
        type="range"
        className={styles.range}
        min={min}
        max={max}
        step={step}
        value={valueMin}
        onChange={(event) => {
          const value = Number(event.target.value)
          if (value <= valueMax) {
            onChangeMin(value)
          }
        }}
        aria-label={aria['aria-label-min']}
      />
      <input
        type="range"
        className={styles.range}
        min={min}
        max={max}
        step={step}
        value={valueMax}
        onChange={(event) => {
          const value = Number(event.target.value)
          if (value >= valueMin) {
            onChangeMax(value)
          }
        }}
        aria-label={aria['aria-label-max']}
      />
    </div>
  )
}

/** Чекбокс формата: 20×20 radius 4, выбранный — accent с белой галкой. */
function DealTypeCheckbox({
  checked,
  label,
  hint,
  onToggle,
}: {
  checked: boolean
  label: string
  hint: string
  onToggle: () => void
}) {
  return (
    <label className={styles.checkboxRow}>
      <input
        type="checkbox"
        className={styles.checkboxInput}
        checked={checked}
        onChange={onToggle}
      />
      <span className={checked ? `${styles.checkbox} ${styles.checkboxChecked}` : styles.checkbox}>
        {checked && <CheckIcon size={14} className={styles.checkboxMark} />}
      </span>
      <span className={styles.checkboxLabels}>
        <span className={styles.checkboxLabel}>{label}</span>
        <span className={styles.checkboxHint}>{hint}</span>
      </span>
    </label>
  )
}

/** Правая панель фильтров (макет 4019:89): расстояние, формат, цена, залог; Применить/Сбросить. */
export default function FiltersDrawer({ open, filters, onApply, onClose }: FiltersDrawerProps) {
  // Esc закрывает панель.
  useEffect(() => {
    if (!open) {
      return
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        onClose()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, onClose])

  if (!open) {
    return null
  }

  return (
    <div className={styles.root}>
      <div className={styles.backdrop} onClick={onClose} aria-hidden="true" />
      {/* Тело монтируется при каждом открытии — черновик пересобирается из применённых фильтров. */}
      <FiltersDrawerBody filters={filters} onApply={onApply} onClose={onClose} />
    </div>
  )
}

function FiltersDrawerBody({
  filters,
  onApply,
  onClose,
}: {
  filters: CatalogFilters
  onApply: (filters: CatalogFilters) => void
  onClose: () => void
}) {
  // Черновик живёт, пока drawer открыт: «Применить» подтверждает, закрытие — отменяет.
  const [radiusSlider, setRadiusSlider] = useState(() => sliderFromRadius(filters.radiusKm))
  const [dealTypes, setDealTypes] = useState<RentalFormat[]>(filters.dealTypes)
  const [priceMin, setPriceMin] = useState(filters.priceMin ?? 0)
  const [priceMax, setPriceMax] = useState(filters.priceMax ?? MAX_PRICE)
  const [depositMin, setDepositMin] = useState(filters.depositMin ?? 0)
  const [depositMax, setDepositMax] = useState(filters.depositMax ?? MAX_DEPOSIT)

  const closeButtonRef = useRef<HTMLButtonElement>(null)
  // aria-modal-диалог: при открытии фокус внутрь, при закрытии — обратно на открывшую кнопку.
  useEffect(() => {
    const previouslyFocused =
      document.activeElement instanceof HTMLElement ? document.activeElement : null
    closeButtonRef.current?.focus()
    return () => previouslyFocused?.focus()
  }, [])

  function toggleDealType(value: RentalFormat) {
    setDealTypes((current) =>
      current.includes(value)
        ? current.filter((item) => item !== value)
        : [...current, value],
    )
  }

  function apply() {
    onApply({
      radiusKm: radiusFromSlider(radiusSlider),
      dealTypes,
      priceMin: priceMin > 0 ? priceMin : null,
      priceMax: priceMax < MAX_PRICE ? priceMax : null,
      depositMin: depositMin > 0 ? depositMin : null,
      depositMax: depositMax < MAX_DEPOSIT ? depositMax : null,
    })
    onClose()
  }

  function reset() {
    onApply({ ...DEFAULT_FILTERS })
    onClose()
  }

  return (
    <aside className={styles.drawer} role="dialog" aria-modal="true" aria-label="Фильтры">
        <header className={styles.header}>
          <h2 className={styles.title}>Фильтры</h2>
          <button
            type="button"
            ref={closeButtonRef}
            className={styles.close}
            onClick={onClose}
            aria-label="Закрыть фильтры"
          >
            <CloseIcon size={18} />
          </button>
          <p className={styles.subtitle}>Найдите именно то, что нужно — рядом с домом.</p>
        </header>

        <div className={styles.options}>
          <section className={styles.section}>
            <div className={styles.sectionHead}>
              <h3 className={styles.sectionTitle}>Расстояние</h3>
              <span className={styles.sectionValue}>{radiusLabel(radiusFromSlider(radiusSlider))}</span>
            </div>
            <div className={styles.slider}>
              <div className={styles.sliderTrack} />
              <div
                className={styles.sliderFill}
                style={{ left: 0, right: `${100 - (radiusSlider / MAX_RADIUS_KM) * 100}%` }}
              />
              <input
                type="range"
                className={styles.range}
                min={0.1}
                max={MAX_RADIUS_KM}
                step={0.1}
                value={radiusSlider}
                onChange={(event) => setRadiusSlider(Number(event.target.value))}
                aria-label="Радиус поиска"
              />
            </div>
            <div className={styles.sliderCaptions}>
              <span>100 м</span>
              <span>Весь город</span>
            </div>
          </section>

          <section className={styles.section}>
            <h3 className={styles.sectionTitle}>Формат обмена</h3>
            <div className={styles.checkboxes}>
              {DEAL_TYPE_OPTIONS.map(({ value, label, hint }) => (
                <DealTypeCheckbox
                  key={value}
                  checked={dealTypes.includes(value)}
                  label={label}
                  hint={hint}
                  onToggle={() => toggleDealType(value)}
                />
              ))}
            </div>
          </section>

          <section className={styles.section}>
            <div className={styles.sectionHead}>
              <h3 className={styles.sectionTitle}>Цена за день</h3>
              <span className={styles.sectionValue}>{priceLabel(priceMin, priceMax)}</span>
            </div>
            <DualSlider
              min={0}
              max={MAX_PRICE}
              step={50}
              valueMin={priceMin}
              valueMax={priceMax}
              onChangeMin={setPriceMin}
              onChangeMax={setPriceMax}
              aria-label-min="Минимальная цена за день"
              aria-label-max="Максимальная цена за день"
            />
            <div className={styles.moneyInputs}>
              <label className={styles.moneyField}>
                <span className={styles.moneyFieldLabel}>Минимум</span>
                <input
                  type="number"
                  className={styles.moneyFieldValue}
                  min={0}
                  max={priceMax}
                  step={50}
                  value={priceMin}
                  onChange={(event) => {
                    const value = Number(event.target.value)
                    if (value >= 0 && value <= priceMax) {
                      setPriceMin(value)
                    }
                  }}
                />
              </label>
              <label className={styles.moneyField}>
                <span className={styles.moneyFieldLabel}>Максимум</span>
                <input
                  type="number"
                  className={styles.moneyFieldValue}
                  min={priceMin}
                  max={MAX_PRICE}
                  step={50}
                  value={priceMax}
                  onChange={(event) => {
                    const value = Number(event.target.value)
                    if (value >= priceMin && value <= MAX_PRICE) {
                      setPriceMax(value)
                    }
                  }}
                />
              </label>
            </div>
            <p className={styles.sectionHint}>Для вещей, которые сдают за деньги.</p>
          </section>

          <section className={styles.section}>
            <div className={styles.sectionHead}>
              <h3 className={styles.sectionTitle}>Возвратный залог</h3>
              <span className={styles.sectionValue}>{depositLabel(depositMin, depositMax)}</span>
            </div>
            <DualSlider
              min={0}
              max={MAX_DEPOSIT}
              step={100}
              valueMin={depositMin}
              valueMax={depositMax}
              onChangeMin={setDepositMin}
              onChangeMax={setDepositMax}
              aria-label-min="Минимальный залог"
              aria-label-max="Максимальный залог"
            />
            <div className={styles.moneyInputs}>
              <label className={styles.moneyField}>
                <span className={styles.moneyFieldLabel}>Минимум</span>
                <input
                  type="number"
                  className={styles.moneyFieldValue}
                  min={0}
                  max={depositMax}
                  step={100}
                  value={depositMin}
                  onChange={(event) => {
                    const value = Number(event.target.value)
                    if (value >= 0 && value <= depositMax) {
                      setDepositMin(value)
                    }
                  }}
                />
              </label>
              <label className={styles.moneyField}>
                <span className={styles.moneyFieldLabel}>Максимум</span>
                <input
                  type="number"
                  className={styles.moneyFieldValue}
                  min={depositMin}
                  max={MAX_DEPOSIT}
                  step={100}
                  value={depositMax}
                  onChange={(event) => {
                    const value = Number(event.target.value)
                    if (value >= depositMin && value <= MAX_DEPOSIT) {
                      setDepositMax(value)
                    }
                  }}
                />
              </label>
            </div>
            <p className={styles.sectionHint}>Возвращается после возврата вещи.</p>
          </section>
        </div>

        <footer className={styles.footer}>
          <button type="button" className={styles.reset} onClick={reset}>
            Сбросить
          </button>
          <button type="button" className={styles.apply} onClick={apply}>
            Применить
          </button>
        </footer>
      </aside>
  )
}
