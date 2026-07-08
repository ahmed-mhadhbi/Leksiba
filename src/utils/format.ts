export const formatTnd = (value: number) =>
  new Intl.NumberFormat('en-TN', {
    style: 'currency',
    currency: 'TND',
    maximumFractionDigits: 0,
  }).format(value)

export const formatNumber = (value: number) =>
  new Intl.NumberFormat('en-TN').format(value)
