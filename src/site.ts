export const cafe = {
  brand: 'PAUL',
  city: 'Минск',
  street: 'Интернациональная, 21',
  phone: '+375 29 177-22-12',
  map: 'https://yandex.by/maps/org/paul/106379170969/',
  instagram: 'https://www.instagram.com/paul.belarus/',
  folder:
    'https://uhgby-my.sharepoint.com/:f:/g/personal/elena_ermak_uhg_by/El_gpFzN5tZPtwBtJuECgIkBp3GdjJiAzLUGvvZk9rFMJw?e=6UyXsh',
  lat: 53.903647,
  lon: 27.558302,
  hours: [
    {
      days: 'Пн – Пт',
      schema: 'Mo-Fr',
      open: '07:30',
      close: '23:00',
      breakfast: '12:00',
    },
    {
      days: 'Сб – Вс',
      schema: 'Sa-Su',
      open: '08:00',
      close: '23:00',
      breakfast: '14:00',
    },
  ],
}
export const tel = 'tel:' + cafe.phone.replace(/[^+0-9]/g, '')
export const route =
  'https://yandex.by/maps/157/minsk/?rtext=~' + cafe.lat + '%2C' + cafe.lon + '&rtt=pd'
export const nav = [
  ['Меню', '/menu/'],
  ['Завтраки', '/#breakfast'],
  ['О пекарне', '/#story'],
  ['Контакты', '/#visit'],
]
export const money = (price: number) => price.toFixed(2).replace('.', ',') + ' р.'
