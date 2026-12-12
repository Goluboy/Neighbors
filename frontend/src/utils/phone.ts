/**
 * Нормализация российского телефона к формату +7XXXXXXXXXX.
 * Принимает форматы с +7 / 8 / без кода (10 цифр), с любыми разделителями
 * (пробелы, скобки, дефисы). Возвращает null, если номер не удаётся распознать.
 */
export function parseRuPhone(raw: string): string | null {
  const digits = raw.replace(/\D/g, '')

  let rest: string
  if (digits.length === 11 && (digits.startsWith('7') || digits.startsWith('8'))) {
    rest = digits.slice(1)
  } else if (digits.length === 10) {
    rest = digits
  } else {
    return null
  }

  return `+7${rest}`
}
