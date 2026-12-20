import { sitePath } from './paths'

export const cafe = {
  brand: 'PAUL',
  city: 'Минск',
  instagram: 'https://www.instagram.com/paul.belarus/',
  folder:
    'https://uhgby-my.sharepoint.com/:f:/g/personal/elena_ermak_uhg_by/El_gpFzN5tZPtwBtJuECgIkBp3GdjJiAzLUGvvZk9rFMJw?e=6UyXsh',
}
const daily = (open: string, close: string) => [{ days: 'Ежедневно', schema: 'Mo-Su', open, close }]
export const branches = [
  {
    id: 'international',
    label: 'Интернациональная, 21',
    street: 'ул. Интернациональная, 21',
    landmark: 'Метро «Октябрьская»',
    alt: 'Вход в PAUL и летняя терраса на Интернациональной',
    phone: '+375 29 177-22-12',
    org: '106379170969',
    lat: 53.903647,
    lon: 27.558302,
    hours: [
      { days: 'Пн – Пт', schema: 'Mo-Fr', open: '07:30', close: '23:00' },
      { days: 'Сб – Вс', schema: 'Sa-Su', open: '08:00', close: '23:00' },
    ],
    breakfast: true,
  },
  {
    id: 'marx',
    label: 'Карла Маркса, 17',
    street: 'ул. Карла Маркса, 17',
    landmark: 'Метро «Площадь Ленина»',
    alt: 'Столик у окна в зале PAUL на Карла Маркса',
    phone: '+375 29 329-97-75',
    org: '210637050046',
    lat: 53.896436,
    lon: 27.553947,
    hours: daily('08:00', '23:00'),
    breakfast: true,
  },
  {
    id: 'avenue',
    label: 'Независимости, 48',
    street: 'пр-т Независимости, 48',
    landmark: 'Метро «Площадь Якуба Коласа» · На карте — б-р Мулявина, 2',
    alt: 'Фасад PAUL у площади Якуба Коласа',
    phone: '+375 29 624-26-36',
    org: '210720313594',
    lat: 53.91468,
    lon: 27.583085,
    hours: daily('08:00', '23:00'),
    breakfast: false,
  },
  {
    id: 'dana',
    label: 'ТРЦ Dana Mall',
    street: 'ул. Петра Мстиславца, 11',
    landmark: '1-й этаж · Метро «Восток»',
    alt: 'Витрина PAUL на первом этаже Dana Mall',
    phone: '+375 29 312-78-14',
    org: '192106098226',
    lat: 53.93397,
    lon: 27.653372,
    hours: daily('09:00', '22:00'),
    breakfast: false,
  },
  {
    id: 'zamok',
    label: 'ТЦ «Замок»',
    street: 'пр-т Победителей, 65',
    landmark: '1-й этаж · Остановка «Площадь Государственного флага»',
    alt: 'Прилавок PAUL в торговом центре «Замок»',
    phone: '+375 29 122-72-37',
    org: '174417984424',
    lat: 53.926223,
    lon: 27.518499,
    hours: daily('10:00', '22:00'),
    breakfast: false,
  },
].map((b) => ({
  ...b,
  map: 'https://yandex.by/maps/org/paul/' + b.org + '/',
  tel: 'tel:' + b.phone.replace(/[^+0-9]/g, ''),
  route: 'https://yandex.by/maps/157/minsk/?rtext=~' + b.lat + '%2C' + b.lon + '&rtt=pd',
  photo: sitePath('/images/minsk/' + b.id),
}))
export type Branch = (typeof branches)[number]
export const defaultBranch = branches[0]
export const breakfastHours = 'В будни до 12:00, в выходные до 14:00'
export const breakfastAddresses = branches
  .filter((b) => b.breakfast)
  .map((b) => b.label.replace(', ', ', '))
  .join(' и ')
export const breakfastPlaces = 'Завтраки подаём по двум адресам — ' + breakfastAddresses
export const nav = [
  ['Меню', sitePath('/menu/')],
  ['Завтраки', sitePath('/#breakfast')],
  ['О нас', sitePath('/#story')],
  ['Пекарни', sitePath('/#visit')],
]
export const money = (price: number) => price.toFixed(2).replace('.', ',') + ' р.'
