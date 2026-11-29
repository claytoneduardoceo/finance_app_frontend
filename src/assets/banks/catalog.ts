const bankLogoModules = import.meta.glob<string>(
  './*.{svg,png,jpg,jpeg,webp}',
  {
    eager: true,
    import: 'default',
  },
)

const bankLogoBackgroundColors: Record<string, string> = {
  'abc-brasil': '#1e1e1e',
  ailos: '#165c7d',
  'almah-conta': '#ffffff',
  artta: '#000000',
  asaas: '#000000',
  arbi: '#14625d',
  bmg: '#462a71',
  bmp: '#33beff',
  bs2: '#3333cc',
  'btg-pacutal': '#001e61',
  c6: '#000000',
  'da-amazonia': '#ffcc00',
  daycoval: '#001c55',
  brasil: '#33348e',
  'estado-do-espirito-santo': '#004b8d',
  'estado-do-para': '#ea1c24',
  'estado-do-sergipe': '#00622a',
  nordeste: '#a80a35',
  industrial: '#fafbfb',
  inter: '#ff7a00',
  mercantil: '#d3d3d3',
  original: '#fefefe',
  pan: '#0ab2f9',
  paulista: '#293a56',
  pine: '#565859',
  rendimento: '#002d5b',
  safra: '#00003c',
  'santander-brasil': '#ea1d25',
  sofisa: '#f8b124',
  topazio: '#50c3c7',
  triangulo: '#8cd133',
  votorantim: '#5c73b8',
  'bank-of-america': '#3366cc',
  banrisul: '#0788fe',
  'bees-bank': '#000000',
  'bk-bank': '#00003c',
  'bnp-paripas': '#00975f',
  bradesco: '#cc2229',
  brb: '#00adef',
  caixa: '#0d6fab',
  capitual: '#0f90ff',
  'conta-simples': '#2dcd69',
  contbank: '#0d1124',
  cora: '#fe3e6d',
  credisis: '#fbc707',
  cresol: '#005c46',
  dock: '#00d8d8',
  efi: '#f37021',
  grafeno: '#fcc23d',
  'ifood-pago': '#fdfdfd',
  infinitepay: '#00ee26',
  ip4y: '#67666a',
  itau: '#33348e',
  iugo: '#000000',
  'lets-bank': '#ff7140',
  linker: '#ff6d5c',
  magalupay: '#6e7276',
  'mercado-pago': '#28316b',
  modobank: '#5064ff',
  mufg: '#e30613',
  'multiplo-bank': '#001f1f',
  neon: '#0f92ff',
  nu: '#f4f4f4',
  'omie-cash': '#001e27',
  omni: '#f47920',
  orionpay: '#e06a2f',
  pagseguro: '#dde05b',
  paycash: '#000000',
  picpay: '#11c76f',
  pinbank: '#f3a318',
  'quality-digital-bank': '#6e6e70',
  recargapay: '#053e6e',
  sicoob: '#6ebb49',
  sicredi: '#146e37',
  sisprime: '#0047bb',
  squid: '#ff3464',
  starbank: '#2692ff',
  stone: '#00a868',
  sulcredi: '#1b6b2f',
  transfera: '#1fbfae',
  unicred: '#004a35',
  uniprime: '#7a5800',
  uzzipay: '#53a000',
  'xp-investimentos': '#000000',
  'zemo-bank': '#1089ff',
}

export type BankLogoAsset = {
  src: string
  backgroundColor: string
}

const bankLogoCatalog: Record<string, BankLogoAsset> = {}

for (const [path, url] of Object.entries(bankLogoModules)) {
  const fileName = path.slice(path.lastIndexOf('/') + 1)
  const imageKey = fileName.slice(0, fileName.lastIndexOf('.'))
  const backgroundColor = bankLogoBackgroundColors[imageKey]

  if (!backgroundColor) {
    throw new Error(`Missing background color for bank logo "${imageKey}".`)
  }

  bankLogoCatalog[imageKey] = { src: url, backgroundColor }
}

export const bankLogoKeys = Object.keys(bankLogoCatalog).sort()

const bankLogoLabels: Record<string, string> = {
  brasil: 'Banco do Brasil',
  'btg-pacutal': 'BTG Pactual',
  'da-amazonia': 'Banco da Amazônia',
  itau: 'Itaú',
  nu: 'Nubank',
  'santander-brasil': 'Santander',
  'xp-investimentos': 'XP Investimentos',
}

const bankLogoAliases: Record<string, string[]> = {
  brasil: ['Banco do Brasil', 'BB'],
  'btg-pacutal': ['BTG Pactual', 'BTG-Pactual'],
  c6: ['C6 Bank'],
  nu: ['Nubank'],
}

function normalizeBankLogoName(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

export function getBankLogoLabel(imageKey: string) {
  return (
    bankLogoLabels[imageKey] ??
    imageKey
      .split('-')
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join(' ')
  )
}

export function findBankLogoKey(value: string) {
  const normalizedValue = normalizeBankLogoName(value)
  if (!normalizedValue) {
    return undefined
  }

  return bankLogoKeys.find((imageKey) => {
    const candidates = [
      imageKey,
      getBankLogoLabel(imageKey),
      ...(bankLogoAliases[imageKey] ?? []),
    ]

    return candidates.some((candidate) => {
      const normalizedCandidate = normalizeBankLogoName(candidate)
      return ` ${normalizedValue} `.includes(` ${normalizedCandidate} `)
    })
  })
}

export function searchBankLogoKeys(value: string) {
  const normalizedValue = normalizeBankLogoName(value).replace(/\s/g, '')
  if (!normalizedValue) {
    return bankLogoKeys
  }

  return bankLogoKeys.filter((imageKey) =>
    [imageKey, getBankLogoLabel(imageKey), ...(bankLogoAliases[imageKey] ?? [])]
      .some((candidate) =>
        normalizeBankLogoName(candidate)
          .replace(/\s/g, '')
          .includes(normalizedValue),
      ),
  )
}

export function getBankLogoAsset(
  imageKey: string | null | undefined,
): BankLogoAsset | undefined {
  return imageKey ? bankLogoCatalog[imageKey.toLowerCase()] : undefined
}
