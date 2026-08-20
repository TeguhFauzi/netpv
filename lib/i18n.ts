import { cookies } from 'next/headers';

const dictionaries = {
  id: () => import('../locales/id.json').then((module) => module.default),
  en: () => import('../locales/en.json').then((module) => module.default),
};

export type Locale = keyof typeof dictionaries;

export const getLocale = async (): Promise<Locale> => {
  const cookieStore = await cookies();
  const locale = cookieStore.get('NEXT_LOCALE')?.value;
  if (locale === 'en') return 'en';
  return 'id'; // default locale
};

export const getDictionary = async () => {
  const locale = await getLocale();
  return dictionaries[locale]();
};
