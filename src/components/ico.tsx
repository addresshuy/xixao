import {
  AlarmClock, ArrowLeft, Banknote, Bell, BellOff, Bike, BookOpen, Box, Briefcase, Bug, Building2, Bus, Calendar, CalendarDays, Camera, ChartNoAxesColumn,
  Check, CircleAlert, CircleCheck, CircleX, ClipboardList, Clock, CloudLightning, CloudRain, CloudSun, Coffee, Cloud, CloudFog, Compass,
  Droplet, Eye, FlaskConical, Flag, Flower2, Footprints, Fuel, Gift, Globe, Hand, Handshake, HardHat, Heart, House, Image as Picture, Landmark, Leaf,
  Lightbulb, Link2, ListChecks, Lock, MapPin, Map as MapIcon, Megaphone, MessageCircle, Mic, Minus, MonitorSmartphone, Moon, Newspaper, NotebookPen, Package,
  PartyPopper, Pencil, Phone, Pill, Plane, Plus, Receipt, RefreshCw, Ruler, Scale, Scissors, Search, Settings, Share2, Shield, ShoppingBasket, Shovel, Ship, Siren,
  Smile, Sparkles, SprayCan, Sprout, Star, Store, Sun, Sunrise, Tag, ThumbsUp, Tractor, Trash2, TrendingDown, TrendingUp, Trophy, Truck, User, Users,
  Utensils, Wallet, Waves, Wheat, Wrench, ArrowDown, ArrowUp, ArrowUpDown, BadgeCheck, CreditCard, Type, type LucideIcon,
} from "lucide-react";

/**
 * Dữ liệu và lời trong app đánh dấu hình bằng emoji cho gọn; khi vẽ ra màn hình thì đổi sang hình nét
 * cùng một kiểu để cô chú dễ nhận và máy nào cũng giống nhau. Cây trái (🥭, 🌽...) giữ nguyên vì có màu mới nhận ra.
 */
const MAP: Record<string, LucideIcon> = {
  "🧺": ShoppingBasket, "✅": CircleCheck, "✔": Check, "🌱": Sprout, "📍": MapPin, "📅": Calendar, "💰": Wallet, "🤝": Handshake, "🚚": Truck, "🚛": Truck,
  "🙋": Hand, "🌟": Star, "⭐": Star, "⚠": CircleAlert, "🛻": Store, "🏪": Store, "📖": BookOpen, "👥": Users, "🚜": Tractor, "💧": Droplet, "🐛": Bug, "🐞": Bug,
  "🎉": PartyPopper, "🚨": Siren, "👷": HardHat, "📣": Megaphone, "📢": Megaphone, "📋": ClipboardList, "💹": TrendingUp, "📈": TrendingUp, "🏡": House, "🏠": House,
  "✏": Pencil, "✍": Pencil, "🧾": Receipt, "🗺": MapIcon, "📷": Camera, "🎤": Mic, "🧪": FlaskConical, "🧑‍🌾": Shovel, "🔔": Bell, "🔕": BellOff, "📦": Package,
  "📉": TrendingDown, "💬": MessageCircle, "🙌": Hand, "💊": Pill, "👀": Eye, "🌿": Leaf, "🌊": Waves, "➕": Plus, "➖": Minus, "🧰": Briefcase, "🛡": Shield, "🛠": Wrench,
  "🔧": Wrench, "💵": Banknote, "💸": Banknote, "💚": Heart, "🌧": CloudRain, "🌦": CloudRain, "❌": CircleX, "⚖": Scale, "🚩": Flag, "🙏": Heart, "🗑": Trash2, "📞": Phone,
  "☎": Phone, "📝": NotebookPen, "📒": NotebookPen, "💡": Lightbulb, "✂": Scissors, "🛶": Ship, "🛵": Bike, "🚌": Bus, "🔒": Lock, "🔁": RefreshCw, "🔄": RefreshCw,
  "♻": RefreshCw, "📰": Newspaper, "🏆": Trophy, "🎁": Gift, "✨": ListChecks, "⛽": Fuel, "☀": Sun, "👍": ThumbsUp, "🏷": Tag, "🍚": Utensils, "🍲": Utensils, "⛏": Shovel,
  "⛈": CloudLightning, "🌤": CloudSun, "☁": Cloud, "🌫": CloudFog, "☔": CloudRain, "☕": Coffee, "🧱": Box, "🧭": Compass, "🦺": HardHat, "🥗": Utensils, "🚁": Plane, "🙂": Smile, "😊": Smile,
  "😴": Moon, "💤": Moon, "🕘": Clock, "🕒": Clock, "🕑": Clock, "⏰": AlarmClock, "⏳": Clock, "🔗": Link2, "🔎": Search, "📤": Share2, "📏": Ruler, "📊": ChartNoAxesColumn, "👤": User, "👵": User,
  "🏦": Landmark, "🏅": BadgeCheck, "🌐": Globe, "🌉": Building2, "🌅": Sunrise, "✋": Hand, "⚙": Settings, "🌾": Wheat, "🔠": Type, "🔤": Type, "📲": MonitorSmartphone, "📶": MonitorSmartphone,
  "🧴": SprayCan, "🌼": Flower2, "🌸": Flower2, "💪": Package, "🏃": Footprints, "🖼": Picture, "🤑": Banknote, "😓": Users, "↕": ArrowUpDown, "💳": CreditCard, "🗓": CalendarDays, "←": ArrowLeft,
  "🪄": Sparkles, "⬆": ArrowUp, "⬇": ArrowDown,
};

/** Hình nét theo emoji; chữ, thẻ JSX hoặc emoji chưa có hình thì giữ nguyên. `className` để chỉnh cỡ, màu. */
export function Ico({ e, className = "" }: { e: React.ReactNode; className?: string }) {
  if (typeof e !== "string") return <>{e}</>;
  const key = e.trim().replace(/\uFE0F/g, "");
  const I = MAP[key];
  if (!I) return <span aria-hidden className={className}>{e}</span>;
  const star = I === Star;
  return <I aria-hidden width="1.2em" height="1.2em" strokeWidth={2.2} className={`inline-block shrink-0 align-[-0.22em] ${star ? "fill-amber-400 text-amber-500" : ""} ${className}`} />;
}

const RX = new RegExp(`(${Object.keys(MAP).sort((a, b) => b.length - a.length).join("|")})\\uFE0F?`, "gu");

/** Câu chữ có sẵn emoji (nhãn, lời báo lưu trong máy chủ): đổi emoji sang hình nét, chữ giữ nguyên. */
export function Txt({ t }: { t: React.ReactNode }) {
  if (typeof t !== "string") return <>{t}</>;
  const parts = t.split(RX);
  if (parts.length === 1) return <>{t}</>;
  return <>{parts.map((p, i) => (i % 2 ? <Ico key={i} e={p} /> : p))}</>;
}
