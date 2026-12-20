import { categoryIcon, Ico } from '../../lib/icons'

/** Ikon kategori (Iconsax Bulk) di lingkaran bertint warna kategori. */
export function CategoryBadge({ icon, color, size = 42 }: { icon: string; color: string; size?: number }) {
  return (
    <span
      className="grid shrink-0 place-items-center rounded-full"
      style={{ width: size, height: size, background: `${color}1F` }}
    >
      <Ico icon={categoryIcon(icon)} size={Math.round(size * 0.52)} color={color} />
    </span>
  )
}
