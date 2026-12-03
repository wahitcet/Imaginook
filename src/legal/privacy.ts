import type { Lang } from '@/i18n';

/**
 * The privacy policy shown in the app. docs/privacy.html carries the same text for the
 * Play Store listing; change both together.
 */
export const PRIVACY_UPDATED = '2026-12-03';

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
        heading: 'Fotoğraflar ve kamera',
        body: 'Hikâye Atölyesi\'nde çocuğunuz isterse sayfalara galeriden fotoğraf ekleyebilir ya da kamerayla yeni fotoğraf çekebilir. Galeri için sistemin fotoğraf seçicisi kullanılır, bu yüzden galerinin tamamına erişim istenmez; yalnızca seçilen fotoğraf görülür. Kamera için kamera izni istenir. Fotoğrafların bir kopyası yalnızca uygulamanın içinde, cihazda saklanır; hiçbir yere gönderilmez. Bir fotoğraf hiçbir kitapta kullanılmadığında silinir. İzin verilmezse uygulamanın geri kalanı normal çalışır.',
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
        heading: 'Photos and camera',
        body: 'In the Story Workshop your child can choose to add a photo from the gallery to a page, or take a new one with the camera. The gallery uses the system photo picker, so the app never gets access to the whole gallery; it only sees the chosen photo. The camera asks for camera permission. A copy of the photo is stored only inside the app, on the device, and is never sent anywhere. A photo is deleted once no book uses it. If permission is not given, the rest of the app works normally.',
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
