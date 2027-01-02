"use strict";
(() => {
const lessons = {
  index: {
    tr: ["Gitar klavyesi", "İki parmakla", "Mi minör", "Dört açık tel, iki basılı perde. Klavyede bir akor kurup sesini ve adını birlikte keşfet.",
      ["Şekli kur", "Akustik veya elektro gitarı seç. Standart akortta “Örnek şekil” düğmesine bas. Kendin denemek için 5. ve 4. tellerin ikinci perdesini seç. Diğer dört telin soldaki adlarına dokunarak onları açık bırak.", "Yeşil noktalar basılan perdeleri, halkalar açık telleri gösterir."],
      ["Akoru dinle", "Hepsini çal’a bas. Akor analizi bölümünde Em kartını bul. Altı tel çalsa da yalnızca üç farklı nota duyarsın. Bunlar Mi, Sol ve Si.", "Em, Mi minörün kısa yazımıdır."],
      "“Keşfet” satırında önce C, sonra C/E seç. İkisini de çal. En pes nota değiştiğinde akorun nasıl duyulduğuna dikkat et."],
    en: ["Fretboard", "Two fingers,", "E minor", "Four open strings and two fretted notes. Build a chord, hear it and find its name.",
      ["Build the shape", "Choose acoustic or electric guitar in standard tuning, then select Try a shape. To do it by hand, fret strings 5 and 4 at the second fret. Tap the names of the other four strings to leave them open.", "Solid dots mark frets. Rings show open strings."],
      ["Listen to the chord", "Play all six strings and find Em in the chord analysis. Six strings give you just three distinct note names, E, G and B.", "Em is shorthand for E minor."],
      "Choose C and then C/E in the examples. Play both shapes and listen for the change in the lowest note."]
  },
  solo: {
    tr: ["Solo atölyesi", "Bir akor dizisi,", "üç farklı solo", "Aynı eşlikle üç yorumu dinle. İlk turda ritme, ikinci turda cümlenin bittiği notaya kulak ver.",
      ["Bir başlangıç seç", "Hazır diziden Rock’ı seç ve Hemen üç solo üret’e bas. Kendi akorlarınla çalışmak istersen kayıtlı bir dizi seçip Diziyi kullan’a bas.", "Hazır dizi, ilk deneme için akorları senin yerine seçer."],
      ["Üçünü de dinle", "Kartlardaki Dinle düğmelerini sırayla dene. Sevdiğin cümlenin nasıl çalındığını görmek için Gitar TAB bölümünü aç. Soloyu kaydet ile seçimini kitaplığa ekle.", "Yıldızlarla puan verebilir, İndir ile ses dosyası alabilirsin."],
      "Aynı dizide bir kez daha solo üret. İlk notanın vuruştan önce mi sonra mı geldiğini karşılaştır."],
    en: ["Solo studio", "One progression,", "three solos", "Listen to three takes over the same chords. Focus on rhythm first, then on the note each phrase lands on.",
      ["Pick a starting point", "Choose Rock in the preset menu and generate three solos. To use your own chords, select a saved progression and load it instead.", "A preset provides the chords for your first take."],
      ["Compare the takes", "Play the cards one at a time. Open Guitar TAB to see how a phrase is played. Save your favorite solo to the library.", "Rate a take with stars or download an audio file."],
      "Generate another set with the same progression. Compare where the first note falls against the beat."]
  },
  songs: {
    tr: ["Şarkı analizi", "Kaydın içindeki", "akorları bul", "Bir gitar kaydıyla başla. Zaman çizelgesindeki tahminleri kulağınla kontrol ederek kendi dizini oluştur.",
      ["Dosyayı seç", "Ses dosyası seç alanına cihazındaki kaydı ekle. Dosyayı analiz et’e bas. Şarkı bağlantısı yalnızca referans olarak saklanır. Analiz için ses dosyası gerekir.", "En fazla 25 MB ve 8 dakika. Kayıt cihazında işlenir."],
      ["Zamana göre kontrol et", "Tablodaki zaman aralığını kayıttan dinle. Öneri kulağına uymuyorsa Düzelt sütunundan kök notayı ve akor türünü değiştir. Kullanacağın satırları işaretleyip diziyi kaydet.", "Belirsiz satırları atlayabilirsin. Eşleşme yüzdesi kesinlik göstermez."],
      "Önce yalnızca nakaratı seç. Akor geçişlerini daha rahat duymak için bu kısa bölümü enstrümanınla birlikte çal."],
    en: ["Song analysis", "Hear the chords", "in a recording", "Start with a guitar recording and use your ears to check the suggested progression.",
      ["Choose the audio", "Select a local file and start the analysis. A song link is an optional reference. The app needs the actual audio file to find chords.", "Files stay on your device. The limit is 25 MB and eight minutes."],
      ["Check the timestamps", "Listen to the corresponding passage in your recording. Adjust the root and chord type in the correction column if needed. Tick the rows you want and save the progression.", "Skip uncertain rows. A match score is not a probability."],
      "Try just the chorus first. Play along with this short section to hear where the chords change."]
  },
  midi: {
    tr: ["Ses → MIDI", "Sesten", "notaya", "Bir gitar cümlesini düzenlenebilir notalara dönüştür. En temiz başlangıç, tek enstrümanlı kısa bir kayıt.",
      ["Kaydına uygun modu seç", "MP3, MP4, AAC veya M4A dosyanı seç. Tek tek çalınan notalar için Melodi’yi, aynı anda duyulan notalar için Çok sesli’yi dene. MIDI’ye dönüştür’e bas.", "Çok sesli algılama deneyseldir. MP4 dosyalarında yalnızca ses işlenir."],
      ["Önizlemeyi oku", "Soldan sağa zaman ilerler. Yukarıdaki çizgiler daha tiz, uzun çizgiler daha uzun süren notaları gösterir. MIDI indir ile dosyayı al ve müzik programında aç.", "Bu örnekte altı saniyelik kayıttan dokuz nota çıkarıldı."],
      "MIDI dosyası gitarın tınısını taşımaz. Programında bir enstrüman seç, ardından notaları asıl kayıtla karşılaştır."],
    en: ["Audio → MIDI", "From sound", "to notes", "Turn a guitar phrase into editable notes. Start with a short recording of one instrument.",
      ["Choose the detection mode", "Select an MP3, MP4, AAC or M4A file. Use Melody for one note at a time or Polyphonic for simultaneous notes. Choose Convert to MIDI.", "Polyphonic detection is experimental. Only the audio of an MP4 is used."],
      ["Read the preview", "Time moves from left to right. Higher bars indicate higher pitches. Longer bars mean longer notes. Download the MIDI file and open it in your music software.", "This six-second example produced nine detected notes."],
      "MIDI does not carry the original guitar tone. Choose an instrument in your music software and compare the notes with the recording."]
  },
  tab: {
    tr: ["TAB analizi", "Bir melodinin", "gamını bul", "Perde numaralarından başlayıp melodinin altına yakışacak akorları dene.",
      ["Telleri doldur", "Örnek yükle’ye bas veya bir kutuya perde numarası yaz. Üst satır en ince tel, 0 açık tel. Aynı sütundaki notalar birlikte çalar. Boşluk tuşuyla dinle ve durdur.", "Aynı telde iki perde arasındaki + ile geçiş tekniği ekle."],
      ["Eşliğini seç", "Akor ve varyant öner’i açıp Gamı bul’a bas. Olası gamlar listesinden birini seç. Eşlik seçeneklerinde önce basit akoru, ardından aynı karttaki varyantları dene.", "Örnekteki notalar La doğal minöre uyuyor. Başka gamlar da uyabilir."],
      "Aynı teldeki iki notadan ikincisini seçip S’ye bas. Slide süresini değiştirip tekrar dinle. TAB’ı kaydet düzenlemelerini korur, MIDI indir ise notaları dışa aktarır."],
    en: ["TAB analysis", "Find a scale", "for your melody", "Start with fret numbers and try chords underneath the melody.",
      ["Fill the strings", "Load the example or enter a fret number in a cell. The top row is the thinnest string. Zero means open. Notes in the same column sound together. Press Space to play or stop.", "Use + between two frets on one string to add a transition."],
      ["Choose the harmony", "Enable chord suggestions and find the scale. Select a candidate and try the basic chord before comparing the variations in the same card.", "The example fits A natural minor. Other scales may also fit."],
      "Select the second of two frets on the same string and press S. Adjust slide length and listen again. Save TAB keeps your edits. Download MIDI exports the notes."]
  }
};
  const fretboardNotes = {
    tr: [
      ["Teller ve perdeler",
       "1. tel üstte, en kalın tel altta. Gitar akordunu değiştirdiğinde tel adları ve perdelerdeki notalar güncellenir. Her telde tek nota seçebilirsin. Susturmak için seçili perdeye tekrar dokun veya × işaretine bas.",
       "0, açık teli gösterir. Aynı telde 12. perde açık telden bir oktav, 24. perde iki oktav daha tizdir."],
      ["Akor adını oku",
       "C/E, en pes notası Mi olan Do majördür. Akorun kökü yine Do’dur. Analiz eksik sesleri gösterir. Kökü çalınmayan akorları tahmin etmez. İki farklı ses seçtiğinde genellikle aralarındaki mesafeyi görürsün.",
       "♯ ve ♭ ile notaların yazımını değiştirebilirsin. Analiz, akorun aralıklarına uygun harfleri kullanır. Bu yüzden C♯ majörde E♯, Cdim7 akorunda B♭♭ görebilirsin."],
      ["Klavye kısayolları","Klavye alanına gir","Perdeler ve teller arasında gezin","Telin başına veya sonuna git","Notayı seç veya sustur"]
    ],
    en: [
      ["Strings and frets",
       "String 1 is at the top and the thickest string is at the bottom. Changing the tuning updates the string names and fret labels. Choose one note per string. Tap the same fret again or select × to mute it.",
       "0 means an open string. Fret 12 sounds one octave above the open string and fret 24 sounds two octaves above it."],
      ["Read a chord name",
       "C/E is a C major chord with E as its lowest note. C is still the root. The analysis lists omitted notes and only suggests chords whose roots you played. Two distinct notes usually give you an interval.",
       "Use ♯ or ♭ to change the spelling on the fretboard. The analysis spells notes according to their intervals, so you may see E♯ in C♯ major or B♭♭ in Cdim7."],
      ["Keyboard shortcuts","Enter the fretboard","Move between frets and strings","Jump to the start or end of a string","Select or mute a note"]
    ]
  };
  function fretboardGuide(lang) {
    const [strings, harmony, shortcuts] = fretboardNotes[lang];
    const keys = [["Tab"],["← ↑ ↓ →"],["Home","End"],["Enter",lang==="en" ? "Space" : "Boşluk"]];
    return `
      <div class="fretboard-notes">
        ${[strings,harmony].map(([heading, first, second], i) => `
          <section>
            <span class="folio">0${i+3}</span>
            <h3>${heading}</h3><p>${first}</p><p>${second}</p>
          </section>`).join("")}
      </div>
      <section class="guide-keys">
        <h3>${shortcuts[0]}</h3>
        <dl>${keys.map((row,i)=>`
          <div><dt>${row.map(key=>`<kbd>${key}</kbd>`).join(" ")}</dt><dd>${shortcuts[i+1]}</dd></div>`).join("")}
        </dl>
      </section>`;
  }

  const trigger = document.querySelector(".read-guide");
  const page = trigger.dataset.lesson;
  const guide = document.getElementById("field-guide");
  const fold = guide.parentElement;

  function toggle(open) {
    if (open && guide.lang !== document.documentElement.lang) build();
    trigger.setAttribute("aria-expanded", String(open));
    guide.inert = !open;
    fold.classList.toggle("expanded", open);
    if (!open) {
      trigger.focus({preventScroll:true});
      if (fold.getBoundingClientRect().top < 48) trigger.closest("section").scrollIntoView({block:"start"});
    }
  }

  function build() {
    const en = document.documentElement.lang === "en";
    const lang = en ? "en" : "tr";
    const [, title, accent, lead, first, second, tip] = lessons[page][lang];

    const spread = ([heading, body, caption], i) => `
      <section class="spread">
        <div><span class="folio">0${i}</span><h3>${heading}</h3><p>${body}</p></div>
        <figure>
          <button type="button" class="plate" aria-expanded="false" aria-label="${en ? 'Zoom screenshot' : 'Ekran görüntüsünü büyüt'} · ${heading}">
            <img src="./tutorial/${page}-${lang}-${i}.png${page==="index" && i===2 ? "?v=guide2" : ""}" alt="${heading}">
          </button>
          <figcaption>${caption}</figcaption>
        </figure>
      </section>`;
    // All copy is local and the page key comes from the static header.
    guide.lang = lang;
    guide.setAttribute("aria-labelledby", "lesson-title");
    guide.innerHTML = `
      <article>
        <h2 id="lesson-title">${title} <em>${accent}</em></h2>
        <p class="standfirst">${lead}</p>
        ${spread(first, 1)}${spread(second, 2)}
        ${page==="index" ? fretboardGuide(lang) : ""}
        <aside><strong>${en ? 'Try this' : 'Bir de bunu dene'}</strong><p>${tip}</p></aside>
      </article>`;
    for (const plate of guide.querySelectorAll(".plate")) {
      plate.onclick = () => {
        const larger = plate.getAttribute("aria-expanded") !== "true";
        plate.setAttribute("aria-expanded", String(larger));
        plate.setAttribute("aria-label", (larger ? (en ? "Shrink screenshot" : "Görüntüyü küçült") :
          (en ? "Zoom screenshot" : "Ekran görüntüsünü büyüt")) + " · " + plate.querySelector("img").alt);
        plate.closest(".spread").classList.toggle("zoomed", larger);
        plate.scrollIntoView({block:"nearest"});
      };
    }
  }

  // Keep the TAB editor's global shortcuts and focus handler out of the guide.
  for (const el of [guide, trigger]) {
    el.addEventListener("keydown", event => {
      if (event.key === "Escape" && !guide.inert) toggle(false);
      event.stopPropagation();
    });
    el.addEventListener("click", event => event.stopPropagation());
  }
  trigger.onclick = () => toggle(guide.inert);
  if (page === "index") {
    function openFretboardGuide() {
      toggle(true);
      trigger.focus({preventScroll:true});
      window.scrollTo({top:0});
    }
    document.querySelector('.jump-links a[href="#guide"]').addEventListener("click", event => {
      event.preventDefault();
      openFretboardGuide();
    });
    if (location.hash === "#guide") openFretboardGuide();
  }
  new MutationObserver(() => {
    if (!guide.inert && guide.lang !== document.documentElement.lang) build();
  }).observe(document.documentElement, {attributes:true, attributeFilter:["lang"]});
})();
