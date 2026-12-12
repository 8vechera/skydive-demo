/* =========================================================================
   СОДЕРЖИМОЕ ПРИЛОЖЕНИЯ — правится здесь, код трогать не нужно.
   Каждый текст — на трёх языках: { ru, en, hy }.
   Факты и цены — из Telegram-канала @skydivearmenia (09.12.2026; номера постов — в BRIEF.md).
   demo: true — НЕ подтверждено компанией → в приложении метка «ДЕМО».
   Армянский текст переведён без носителя языка — перед показом нужна вычитка.
   ========================================================================= */

export const SITE = {
  showDemo: true,             // метки «ДЕМО» и полоса «концепт-демо»; убрать, когда всё подтвердят

  /* Связь. +374 44 888 336 — номер записи из канала; +374 44 888 333 — общий номер Armenian Helicopters (сайт).
     WhatsApp на номере записи НЕ проверен; аккаунта в Telegram для записи нет — только канал. */
  contacts: {
    phones: ["+374 44 888 336", "+374 44 888 333"],
    whatsapp: "37444888336",  // demo: не проверено, что на номере есть WhatsApp
    telegram: null,           // ник менеджера в Telegram (для «Написать в Telegram» с готовым текстом)
    channel: "skydivearmenia",   // Telegram-канал
    instagram: "skydivearmenia", // запись через Direct
    demo: true,
  },

  address: {
    text: {
      ru: "Джрвеж, трасса Ереван — Гарни, 6/14",
      en: "Jrvezh, Yerevan–Garni highway 6/14",
      hy: "Ջրվեժ, Երևան–Գառնի մայրուղի 6/14",
    },
    note: {
      ru: "Адрес Armenian Helicopters. Место встречи в день прыжка обсуждаем при записи.",
      en: "Armenian Helicopters address. We agree on the meeting point when you book.",
      hy: "Armenian Helicopters-ի հասցեն։ Ցատկի օրվա հանդիպման վայրը համաձայնեցնում ենք գրանցման ժամանակ։",
    },
    mapUrl: "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent("Jrvezh, Yerevan-Garni highway 6/14, Armenia"),
  },

  /* 12.12 (Антон): разделы «Программы» (цены 250 000 / 210 000 драм, сертификат), «Как проходит день прыжка»
     и «Перед прыжком» убраны из приложения; их тексты — в git 93019c9 (js/data.js), если понадобятся. */

  faq: [
    { q: { ru: "Я боюсь высоты — это проблема?", en: "I'm afraid of heights — is that a problem?", hy: "Վախենում եմ բարձրությունից՝ դա խնդի՞ր է" },
      a: { ru: "Бояться высоты — нормально: даже инструкторы с тысячами прыжков когда-то боялись. Скажите инструктору, что именно беспокоит, — для этого и нужна подготовка на земле.",
           en: "Being afraid of heights is normal — even instructors with thousands of jumps once were. Tell your instructor exactly what worries you; that's what the ground briefing is for.",
           hy: "Բարձրությունից վախենալը նորմալ է՝ նույնիսկ հազարավոր ցատկեր ունեցող հրահանգիչները ժամանակին վախեցել են։ Ասեք հրահանգչին՝ կոնկրետ ինչն է ձեզ անհանգստացնում. դրա համար է գետնի վրա պատրաստությունը։" } },
    { q: { ru: "Нужна ли физическая подготовка?", en: "Do I need to be fit?", hy: "Պե՞տք է ֆիզիկական պատրաստվածություն" },
      a: { ru: "Нет. Вы прыгаете вместе с опытным инструктором. Раффи прыгал с людьми в 85 и даже 90 лет.",
           en: "No. You jump together with an experienced instructor. Raffi has jumped with people aged 85 and even 90.",
           hy: "Ոչ։ Դուք ցատկում եք փորձառու հրահանգչի հետ։ Ռաֆֆին ցատկել է 85 և նույնիսկ 90 տարեկան մարդկանց հետ։" } },
    { q: { ru: "Кто инструктор?", en: "Who is the instructor?", hy: "Ո՞վ է հրահանգիչը" },
      a: { ru: "Главный инструктор — Раффи: больше 4000 прыжков и лицензия USPA. Он приезжает из США и собирает международную команду — инструкторы из США, Мексики, России и Кувейта.",
           en: "Our chief instructor is Raffi: 4,000+ jumps and a USPA licence. He comes from the US and brings an international team — instructors from the US, Mexico, Russia and Kuwait.",
           hy: "Գլխավոր հրահանգիչը Ռաֆֆին է՝ 4000-ից ավելի ցատկ և USPA լիցենզիա։ Նա գալիս է ԱՄՆ-ից և հավաքում միջազգային թիմ՝ հրահանգիչներ ԱՄՆ-ից, Մեքսիկայից, Ռուսաստանից և Քուվեյթից։" } },
    { q: { ru: "А если парашют не раскроется?", en: "What if the parachute doesn't open?", hy: "Իսկ եթե պարաշյուտը չբացվի՞" },
      a: { ru: "В тандемной системе есть основной и запасной парашюты, а действия в нештатных ситуациях — часть подготовки инструктора. Попросите показать, где запасной и как устроено резервирование, — вам объяснят.",
           en: "A tandem system has a main and a reserve parachute, and handling emergencies is part of instructor training. Ask to be shown where the reserve is and how the backup works — we'll explain.",
           hy: "Տանդեմ համակարգն ունի հիմնական և պահեստային պարաշյուտ, իսկ արտակարգ իրավիճակներում գործողությունները հրահանգչի պատրաստության մասն են։ Խնդրեք ցույց տալ՝ որտեղ է պահեստայինը և ինչպես է այն աշխատում, մենք կբացատրենք։" } },
    { q: { ru: "Как быстро падаешь?", en: "How fast do you fall?", hy: "Որքա՞ն արագ եք ընկնում" },
      a: { ru: "Около 200 км/ч — примерно 55 метров в секунду. В тандеме скорость дополнительно снижает дрог — небольшой тормозной парашют над парой.",
           en: "About 200 km/h — roughly 55 metres per second. In a tandem a drogue, a small stabilising parachute above the pair, slows you down further.",
           hy: "Մոտ 200 կմ/ժ՝ մոտավորապես 55 մետր վայրկյանում։ Տանդեմում արագությունը լրացուցիչ նվազեցնում է դրոգը՝ զույգի վերևում գտնվող փոքր արգելակող պարաշյուտը։" } },
    { q: { ru: "При раскрытии сильно дёрнет?", en: "Is the opening a hard jerk?", hy: "Բացվելիս ուժեղ ցնցո՞ւմ է լինում" },
      a: { ru: "На видео кажется, что человека дёргает вверх, — на самом деле это камера продолжает падать. Вы почувствуете замедление; слайдер помогает куполу наполняться постепенно.",
           en: "On video it looks like you shoot upwards — in fact the camera keeps falling. You'll feel yourself slow down; a slider helps the canopy inflate gradually.",
           hy: "Տեսանյութում թվում է, թե մարդուն վեր են քաշում, իրականում տեսախցիկն է շարունակում ընկնել։ Դուք կզգաք դանդաղում. սլայդերն օգնում է գմբեթին աստիճանաբար լցվել։" } },
    { q: { ru: "Солнечно — значит прыгаем?", en: "It's sunny — so we jump?", hy: "Արևոտ է՝ ուրեմն ցատկո՞ւմ ենք" },
      a: { ru: "Не всегда: важны ветер у земли и на высоте, облачность и видимость. Как мы сообщаем об изменениях и что с записью и оплатой при переносе — спросите заранее.",
           en: "Not always: wind on the ground and at altitude, cloud and visibility all matter. Ask in advance how we tell you about changes and what happens to your booking and payment if the jump moves.",
           hy: "Ոչ միշտ. կարևոր են քամին գետնին և բարձրության վրա, ամպամածությունը և տեսանելիությունը։ Նախապես հարցրեք՝ ինչպես ենք տեղեկացնում փոփոխությունների մասին և ինչ է լինում գրանցման ու վճարման հետ տեղափոխման դեպքում։" } },
    { q: { ru: "Можно подарить прыжок?", en: "Can I give a jump as a gift?", hy: "Կարո՞ղ եմ ցատկ նվիրել" },
      a: { ru: "Да, оформим сертификат. Напишите нам в Instagram слово «подарок» — разберём срок действия, выбор даты и перенос.",
           en: "Yes, we'll issue a certificate. Send us the word “gift” on Instagram — we'll go over validity, dates and rescheduling.",
           hy: "Այո, կձևակերպենք վկայական։ Գրեք մեզ Instagram-ում «նվեր» բառը՝ կքննարկենք վավերականության ժամկետը, ամսաթվի ընտրությունն ու տեղափոխումը։" } },
  ],

  credit: "@nemartynovv",       // автор концепта (подпись внизу); убрать при передаче клиенту
};
