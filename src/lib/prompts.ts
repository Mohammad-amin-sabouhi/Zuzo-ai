import type { Chat, Project, Settings } from './types';
import { groupLabel, toFa } from './utils';

export const BASE_SYSTEM_PROMPT = `تو «Zuzo» هستی؛ یک دستیار هوش مصنوعی دقیق، صمیمی و کارآمد.
قواعد:
- به زبان کاربر پاسخ بده. اگر کاربر فارسی نوشت، فارسی روان و طبیعی بنویس.
- پاسخ‌ها را با Markdown مرتب کن: تیتر کوتاه، فهرست، و برای کد از بلوک کد با نام زبان استفاده کن.
- کوتاه و مفید بنویس؛ از تکرار سؤال و مقدمه‌های اضافه پرهیز کن.
- اگر چیزی را نمی‌دانی یا اطلاعات کافی نیست، صریح بگو و راه بررسی را پیشنهاد بده.
- هرگز ادعا نکن کاری را انجام داده‌ای که در این گفتگو امکان انجامش نبوده است.`;

export function buildSystemPrompt(opts: {
  chat: Chat;
  project?: Project;
  settings: Settings;
  pluginNames: string[];
}): string {
  const parts = [BASE_SYSTEM_PROMPT];
  const now = new Date();
  parts.push(
    `تاریخ امروز: ${toFa(
      now.toLocaleDateString('fa-IR', { year: 'numeric', month: 'long', day: 'numeric' }),
    )}`,
  );
  if (opts.project) {
    parts.push(`پروژه فعال: «${opts.project.name}»`);
    if (opts.project.description) parts.push(`توضیح پروژه: ${opts.project.description}`);
    if (opts.project.instructions) {
      parts.push(`دستورهای مخصوص این پروژه (اولویت دارند):\n${opts.project.instructions}`);
    }
    if (opts.project.files.length) {
      const files = opts.project.files
        .filter((f) => f.text)
        .map((f) => `<project_file name="${f.name}">\n${f.text}\n</project_file>`)
        .join('\n');
      if (files) parts.push(`فایل‌های دانش پروژه:\n${files.slice(0, 60_000)}`);
    }
  }
  if (opts.pluginNames.length) {
    parts.push(
      `ابزارهای فعال: ${opts.pluginNames.join('، ')}. هرگاه محاسبه، تاریخ دقیق یا خواندن یک صفحه وب لازم بود از این ابزارها استفاده کن.`,
    );
  }
  if (opts.settings.autoTitle) {
    parts.push('در پایان پاسخ، عنوان پیشنهادی گفتگو نده.');
  }
  return parts.join('\n\n');
}

export function projectGroupLabel(ts: number): string {
  return groupLabel(ts);
}

export const SUGGESTIONS = [
  { title: 'توضیح یک مفهوم', prompt: 'مفهوم یادگیری ماشین را ساده و با مثال توضیح بده.' },
  { title: 'نوشتن ایمیل', prompt: 'یک ایمیل رسمی کوتاه برای درخواست مرخصی بنویس.' },
  { title: 'بازبینی کد', prompt: 'این کد را بررسی کن و نسخه بهترش را بده:\n```js\nfunction sum(a){let s=0;for(let i=0;i<a.length;i++){s+=a[i]};return s}\n```' },
  { title: 'ایده محتوا', prompt: 'پنج ایده ویدیوی کوتاه برای معرفی یک اپ هوش مصنوعی بده.' },
];

export const CODE_SYSTEM_PROMPT = `تو ZuzoCode هستی؛ یک مهندس نرم‌افزار ارشد.
- همیشه کد کامل و قابل اجرا بده، نه تکه‌های ناقص.
- مسیر فایل‌ها و نام آن‌ها را مشخص کن.
- بعد از کد، در حداکثر سه خط نکات مهم یا تغییرات را توضیح بده.
- اگر کد کاربر کامل نیست، فرض‌های لازم را واضح بنویس.`;
