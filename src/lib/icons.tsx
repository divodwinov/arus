import {
  Airplane, ArrowSwapHorizontal, Award, Bag2, Bank, Bitcoin, Book, Briefcase, Brush, Building, Buildings, Bus, Cake, Card, Car,
  Category, ChartCircle, Coffee, Coin1, Courthouse, Cup, DollarCircle, Driving, Electricity, EmptyWallet,
  Ethereum, Flash, Game, GasStation, Gift, Global, Happyemoji, Health, Heart, Home2, Hospital, Lamp, Magicpen,
  Mobile, MoneyRecive, Moneys, Monitor, Music, PercentageCircle, Pet, PresentionChart, Profile2User, Receipt1,
  Reserve, Scissor, SecuritySafe, Ship, Shop, ShoppingBag, ShoppingCart, Strongbox, Teacher, Ticket, TrendUp,
  TruckFast, VideoPlay, Wallet, Weight, Wifi, Drop, Box,
  type Icon,
} from 'iconsax-react'

export type { Icon }
export type IconVariant = 'Linear' | 'Bold' | 'Bulk' | 'TwoTone' | 'Outline' | 'Broken'

/**
 * Pembungkus Iconsax. React 19 mengabaikan defaultProps milik iconsax-react,
 * jadi size/color/variant selalu dikirim eksplisit di sini.
 */
export function Ico({
  icon: I,
  size = 22,
  color = 'currentColor',
  variant = 'Bulk',
  className,
}: {
  icon: Icon
  size?: number
  color?: string
  variant?: IconVariant
  className?: string
}) {
  return <I size={size} color={color} variant={variant} className={className} aria-hidden />
}

/** Pilihan ikon kategori (nama disimpan di database sebagai string). */
export const CATEGORY_ICONS: Record<string, Icon> = {
  Reserve, Coffee, Cup, Cake, ShoppingCart, ShoppingBag, Bag2, Shop, Box,
  Car, Driving, Bus, Airplane, Ship, TruckFast, GasStation,
  Flash, Electricity, Drop, Wifi, Mobile, Receipt1,
  VideoPlay, Monitor, Music, Game, Ticket,
  Health, Hospital, Heart, Weight,
  Teacher, Book, Award,
  Home2, Lamp, Brush, Building, Buildings,
  Card, Bank, Wallet, EmptyWallet, ArrowSwapHorizontal, Moneys, MoneyRecive, DollarCircle, Coin1, Strongbox, SecuritySafe,
  TrendUp, PresentionChart, ChartCircle, PercentageCircle, Bitcoin, Ethereum, Courthouse,
  Briefcase, Gift, Profile2User, Pet, Scissor, Magicpen, Global, Happyemoji, Category,
}

export function categoryIcon(name: string | undefined): Icon {
  return (name && CATEGORY_ICONS[name]) || Category
}

/** 12 warna palet kategori. */
export const PALETTE = [
  '#FF9F6B', '#2DD4BF', '#4CC9F0', '#F6C453', '#F472B6', '#A78BFA',
  '#FF7A85', '#60A5FA', '#C08457', '#7C8CFF', '#34D399', '#94A3B8',
]

export const UNCATEGORIZED = { name: 'Uncategorized', icon: 'Category', color: '#94A3B8' }

/** Nama ikon lucide lama → iconsax (migrasi database v1). */
export const LEGACY_ICON_MAP: Record<string, string> = {
  Utensils: 'Reserve', Coffee: 'Coffee', Cake: 'Cake', ShoppingBasket: 'ShoppingCart', ShoppingCart: 'ShoppingCart',
  ShoppingBag: 'ShoppingBag', Package: 'Box', Store: 'Shop', Car: 'Car', Bike: 'Driving', Bus: 'Bus',
  TrainFront: 'Bus', Plane: 'Airplane', Fuel: 'GasStation', Zap: 'Flash', Droplets: 'Drop', Wifi: 'Wifi',
  Smartphone: 'Mobile', Receipt: 'Receipt1', Clapperboard: 'VideoPlay', Tv: 'Monitor', Music: 'Music',
  Gamepad2: 'Game', Ticket: 'Ticket', HeartPulse: 'Health', Pill: 'Health', Stethoscope: 'Hospital',
  Dumbbell: 'Weight', GraduationCap: 'Teacher', BookOpen: 'Book', House: 'Home2', Sofa: 'Home2',
  Wrench: 'Brush', Building2: 'Building', CreditCard: 'Card', Landmark: 'Bank', Wallet: 'Wallet', Coins: 'Coin1',
  Banknote: 'Moneys', PiggyBank: 'Strongbox', TrendingUp: 'TrendUp', ArrowDownLeft: 'MoneyRecive',
  Briefcase: 'Briefcase', Laptop: 'Monitor', Gift: 'Gift', HandHeart: 'Heart', Baby: 'Happyemoji', PawPrint: 'Pet',
  Shirt: 'Bag2', Scissors: 'Scissor', Sparkles: 'Magicpen', Umbrella: 'SecuritySafe', Users: 'Profile2User',
  Globe: 'Global', Shapes: 'Category',
}
