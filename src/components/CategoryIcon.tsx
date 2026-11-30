import { Utensils, Bus, ShoppingBag, Package, Gamepad2, House, HeartPulse, BookOpen, Gift, Ellipsis, BriefcaseBusiness, Sparkles, Clock3, ChartNoAxesCombined, ReceiptText, CircleHelp } from 'lucide-react';

const icons = { utensils: Utensils, bus: Bus, 'shopping-bag': ShoppingBag, package: Package, 'gamepad-2': Gamepad2, house: House, 'heart-pulse': HeartPulse, 'book-open': BookOpen, gift: Gift, ellipsis: Ellipsis, 'briefcase-business': BriefcaseBusiness, sparkles: Sparkles, 'clock-3': Clock3, 'chart-no-axes-combined': ChartNoAxesCombined, 'receipt-text': ReceiptText };
export function CategoryIcon({ name, size = 18 }: { name: string; size?: number }) { const Icon = icons[name as keyof typeof icons] ?? CircleHelp; return <Icon size={size} strokeWidth={1.9} />; }
