# Bankino World | بانکینو

نمونه آموزشی فارسی و راست‌چین برای آموزش سواد مالی کودکان ۹ تا ۱۲ ساله. تمام مبالغ و کارت‌ها مجازی هستند.

## اجرا

```sh
npm install
npm run dev
```

به آدرس http://localhost:3000 بروید. برای نسخه نهایی: `npm run build && npm start`.

## معماری
- Next.js App Router، React، TypeScript، SCSS، Redux Toolkit و Motion
- `src/store/slices/gameSlice.ts`: قوانین بازی، تراکنش، پیشرفت و XP
- `src/data/missions.ts`: تعریف مأموریت‌ها و آیتم‌ها
- `src/components/game/Bankino.tsx`: شهر، شروع بازی، دفترچه و پایان
- `src/components/missions/MissionPanel.tsx`: پنج مأموریت تعاملی
- `src/store/StoreProvider.tsx`: ذخیره محلی در مرورگر

## مسیر دمو
۱۰۰ سکه هدیه → کسب سود ۹۰ سکه → ۴۰ نیاز + ۱۰ تفریح + ۱۰۰ پس‌انداز → خرید ۳۰ سکه → تشخیص پیام مشکوک → خرید دوچرخه از قلک.

## تست
```sh
npm run test
npm run typecheck
npm run lint
npm run build
```

آدرس کارت و درگاه صرفاً نمایشی است. هیچ بک‌اند، حساب بانکی یا اطلاعات واقعی لازم نیست. تصاویر اولیه از عناصر CSS و ایموجی ساخته شده‌اند و بعداً می‌توان با دارایی گرافیکی اختصاصی جایگزین کرد.
