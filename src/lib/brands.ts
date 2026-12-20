import type { AccountKind } from '../db/db'

/** A bank or e-wallet with its real logo (files in public/logos, bundled so they work offline). */
export interface Brand {
  id: string
  name: string
  kind: AccountKind
  color: string
  logo: string
  /** background behind the logo (default white) */
  bg?: string
  /** inner padding as a fraction of the size, for wordmarks (default 0 = logo fills the circle) */
  pad?: number
  /** zoom for logo files with built-in white space around the mark */
  scale?: number
  /** extra names that mean this brand, lower-case */
  aliases?: string[]
  /** only match when the account name is exactly one of the aliases (e.g. "dana" also means "fund") */
  exact?: boolean
}

const L = (f: string) => `/logos/${f}`

export const BRANDS: Brand[] = [
  { id: 'bca', name: 'BCA', kind: 'bank', color: '#0060AF', logo: L('bca.svg'), bg: '#0060AF', pad: 0.12, aliases: ['bca', 'bank central asia', 'mybca', 'klikbca'] },
  { id: 'bri', name: 'BRI', kind: 'bank', color: '#00529C', logo: L('bri.webp'), pad: 0.08, aliases: ['bri', 'brimo', 'bank rakyat indonesia'] },
  { id: 'mandiri', name: 'Mandiri', kind: 'bank', color: '#003D79', logo: L('mandiri.webp'), pad: 0.06, aliases: ['mandiri', 'livin', 'bank mandiri'] },
  { id: 'bni', name: 'BNI', kind: 'bank', color: '#F15A23', logo: L('bni.webp'), pad: 0.1, aliases: ['bni', 'wondr', 'bank negara indonesia'] },
  { id: 'bsi', name: 'BSI', kind: 'bank', color: '#00A39D', logo: L('bsi.webp'), aliases: ['bsi', 'bank syariah indonesia', 'byond'] },
  { id: 'jago', name: 'Jago', kind: 'bank', color: '#F2A20C', logo: L('jago.webp'), aliases: ['jago', 'bank jago'] },
  { id: 'seabank', name: 'SeaBank', kind: 'bank', color: '#F05A28', logo: L('seabank.webp'), aliases: ['seabank', 'sea bank'] },
  { id: 'blu', name: 'blu', kind: 'bank', color: '#23B5C5', logo: L('blu.webp'), aliases: ['blu', 'blu bca', 'bca digital'] },
  { id: 'cimb', name: 'CIMB Niaga', kind: 'bank', color: '#EC2428', logo: L('cimb.svg'), pad: 0.04, aliases: ['cimb', 'cimb niaga', 'octo'] },
  { id: 'jenius', name: 'Jenius', kind: 'bank', color: '#00A9E0', logo: L('jenius.webp'), aliases: ['jenius', 'btpn', 'smbc'] },
  { id: 'permata', name: 'Permata', kind: 'bank', color: '#00A651', logo: L('permata.webp'), pad: 0.08, aliases: ['permata', 'permatabank', 'permata bank'] },
  { id: 'danamon', name: 'Danamon', kind: 'bank', color: '#F7A600', logo: L('danamon.webp'), pad: 0.06, aliases: ['danamon', 'bank danamon'] },
  { id: 'btn', name: 'BTN', kind: 'bank', color: '#1B4CB5', logo: L('btn.webp'), pad: 0.1, aliases: ['btn', 'bale', 'bank tabungan negara'] },
  { id: 'ocbc', name: 'OCBC', kind: 'bank', color: '#E30613', logo: L('ocbc.webp'), aliases: ['ocbc', 'ocbc nisp'] },
  { id: 'mega', name: 'Bank Mega', kind: 'bank', color: '#F5A623', logo: L('mega.webp'), pad: 0.08, aliases: ['mega', 'bank mega'], exact: true },
  { id: 'superbank', name: 'Superbank', kind: 'bank', color: '#6F3BD1', logo: L('superbank.webp'), aliases: ['superbank', 'super bank'] },
  { id: 'allo', name: 'Allo Bank', kind: 'bank', color: '#1E1E1E', logo: L('allo.webp'), aliases: ['allo', 'allo bank'], exact: true },
  { id: 'neo', name: 'neobank', kind: 'bank', color: '#F5C400', logo: L('neo.webp'), aliases: ['neobank', 'neo', 'bank neo', 'bnc'], exact: true },
  { id: 'krom', name: 'Krom', kind: 'bank', color: '#6D35D6', logo: L('krom.webp'), aliases: ['krom', 'krom bank'] },
  { id: 'linebank', name: 'LINE Bank', kind: 'bank', color: '#00B900', logo: L('linebank.webp'), scale: 1.25, aliases: ['line bank', 'linebank'] },
  { id: 'tmrw', name: 'TMRW', kind: 'bank', color: '#1A3E8C', logo: L('tmrw.webp'), aliases: ['tmrw', 'uob', 'uob tmrw'] },
  { id: 'gopay', name: 'GoPay', kind: 'ewallet', color: '#00AED6', logo: L('gopay.webp'), scale: 1.45, aliases: ['gopay', 'go pay', 'gojek'] },
  { id: 'ovo', name: 'OVO', kind: 'ewallet', color: '#4C3494', logo: L('ovo.webp'), aliases: ['ovo'] },
  { id: 'dana', name: 'DANA', kind: 'ewallet', color: '#118EEA', logo: L('dana.webp'), aliases: ['dana'], exact: true },
  { id: 'shopeepay', name: 'ShopeePay', kind: 'ewallet', color: '#EE4D2D', logo: L('shopeepay.webp'), aliases: ['shopeepay', 'shopee pay', 'spay'] },
  { id: 'linkaja', name: 'LinkAja', kind: 'ewallet', color: '#E82127', logo: L('linkaja.webp'), aliases: ['linkaja', 'link aja'] },
  { id: 'sakuku', name: 'Sakuku', kind: 'ewallet', color: '#5C8A9E', logo: L('sakuku.webp'), aliases: ['sakuku'] },
]

const BY_ID = new Map(BRANDS.map((b) => [b.id, b]))
const norm = (s: string) => ` ${s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()} `

/** Guess the brand from an account name: "BCA", "Tabungan BCA", "GoPay utama"… */
export function matchBrand(name: string): Brand | undefined {
  const n = norm(name)
  if (n.trim() === '') return undefined
  let best: { b: Brand; len: number } | undefined
  for (const b of BRANDS) {
    for (const a of [b.id, ...(b.aliases ?? [])]) {
      const hit = b.exact ? n === ` ${a} ` : n.includes(` ${a} `)
      if (hit && (!best || a.length > best.len)) best = { b, len: a.length }
    }
  }
  return best?.b
}

/**
 * The brand to show for an account: the one picked in the form, or guessed from the name.
 * `brand === ''` means the user chose "no logo".
 */
export function brandOf(a: { name: string; brand?: string }): Brand | undefined {
  if (a.brand === '') return undefined
  return (a.brand && BY_ID.get(a.brand)) || matchBrand(a.name)
}

export const brandById = (id: string | undefined) => (id ? BY_ID.get(id) : undefined)
