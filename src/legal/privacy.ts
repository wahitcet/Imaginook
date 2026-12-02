import type { Lang } from '@/i18n';

/**
 * The privacy policy shown in the app. docs/privacy.html carries the same text for the
 * Play Store listing; change both together.
 */
export const PRIVACY_UPDATED = '2026-12-02';

export const PRIVACY: Record<Lang, { title: string; sections: { heading: string; body: string }[] }> = {
  tr: {
    title: 'Gizlilik Politikası',
    sections: [
      {
        heading: 'Kısaca',
        body: 'Imaginook hiçbir kişisel bilgi toplamaz, hiçbir yere göndermez ve kimseyle paylaşmaz. Uygulama tamamen internetsiz çalışır; reklam, hesap, analiz veya takip yoktur.',
      },
      {
        heading: 'Cihazda saklananlar',
        body: 'Çocuğunuzun yaptığı yaratıklar, hikâyeler, çizimler, şarkılar, yıldızlar ve ayarlar yalnızca bu cihazın içinde saklanır. Uygulama silindiğinde bunların hepsi de silinir.',
      },
      {
        heading: 'Mikrofon',
        body: 'Hikâye Atölyesi\'nde çocuğunuz isterse hikâyesini kendi sesiyle anlatabilir. Bunun için mikrofon izni istenir. Kayıtlar yalnızca cihazda saklanır, hiçbir yere gönderilmez ve başka bir amaçla kullanılmaz. İzin verilmezse uygulamanın geri kalanı normal çalışır.',
      },
      {
        heading: 'İnternet ve üçüncü taraflar',
        body: 'Imaginook internete bağlanmaz. Üçüncü taraf reklam, analiz veya sosyal medya hizmeti içermez. Uygulama içinde satın alma yoktur.',
      },
      {
        heading: 'Ebeveyn kilidi',
        body: 'Ayarlar bölümüne girmek için yetişkinlerin cevaplayabileceği bir soru sorulur.',
      },
      {
        heading: 'Değişiklikler',
        body: 'Bu politika değişirse güncel hâli uygulamada ve yayın sayfasında yer alır.',
      },
    ],
  },
  en: {
    title: 'Privacy Policy',
    sections: [
      {
        heading: 'In short',
        body: 'Imaginook does not collect, send or share any personal information. The app works completely offline; there are no ads, accounts, analytics or tracking.',
      },
      {
        heading: 'What stays on the device',
        body: "The creatures, stories, drawings, songs, stars and settings your child makes are stored only on this device. They are all removed when the app is uninstalled.",
      },
      {
        heading: 'Microphone',
        body: 'In the Story Workshop your child can choose to tell a story in their own voice. For this the app asks for microphone permission. Recordings are stored only on the device, are never sent anywhere and are not used for anything else. If permission is not given, the rest of the app works normally.',
      },
      {
        heading: 'Internet and third parties',
        body: 'Imaginook does not connect to the internet. It contains no third-party advertising, analytics or social media services. There are no in-app purchases.',
      },
      {
        heading: 'Parental gate',
        body: 'Entering the settings asks a question that grown-ups can answer.',
      },
      {
        heading: 'Changes',
        body: 'If this policy changes, the current version is shown in the app and on its store page.',
      },
    ],
  },
};
