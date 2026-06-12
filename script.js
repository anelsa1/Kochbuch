document.addEventListener('DOMContentLoaded', function() {
  const pfad = window.location.pathname.replace('/', '').trim();
  const keinRezept = pfad === '' || pfad.endsWith('.html');
  if (pfad && !keinRezept) {
    zeigeRezept(pfad);
  } else {
    zeigeStartseite();
  }
});

// Bild vorladen
const vorgeladenes_Bild_GO_Button = new Image();
vorgeladenes_Bild_GO_Button.src = 'bilder/Tomate_zerplatzt_klein.png';

window.addEventListener('popstate', function(event) {
  console.log('popstate:', event.state);
  console.log('ist null?', event.state === null);
  console.log('ist leer?', JSON.stringify(event.state));
 
  if (event.state && event.state.rezept) {
    zeigeRezept(event.state.rezept, false);
  } else if (event.state !== null || event.state === 'start') {
    zeigeStartseite(false);
  }
});


const dauer_slider = document.getElementById('dauer-slider');
const dauerAnzeige = document.getElementById('dauer-anzeige');

function aktualisiereDauerSlider() {
  const min = dauer_slider.min;
  const max = dauer_slider.max;
  const val = dauer_slider.value;
  const prozent = ((val - min) / (max - min)) * 100;
  dauerAnzeige.textContent = `${val} min`;

  // Hintergrund dynamisch setzen
  dauer_slider.style.background = `linear-gradient(to right, #8d97a1 ${prozent}%, #ffffff ${prozent}%)`;

}

dauer_slider.addEventListener('input', aktualisiereDauerSlider);
aktualisiereDauerSlider(); // einmal beim Laden aufrufen damit der Startzustand stimmt

async function toggleMenu(params) {
  const sidebar = document.getElementById('sidebar');
  const body = document.body;

  sidebar.classList.toggle('open');
  body.classList.toggle('menu-open');
}

document.addEventListener('click', function(event) {
  const sidebar = document.getElementById('sidebar');
  const menuButton = document.getElementById('menu-button');

  // nur wenn mobile Ansicht, und Menü bereits geöffnet und wenn click nicht auf sidebar oder button ist.
  if (window.innerWidth <= 768 && sidebar.classList.contains('open')) {
    // Wenn Klick nicht auf Sidebar oder Button
    if (!sidebar.contains(event.target) && !menuButton.contains(event.target)) {
      sidebar.classList.remove('open');
      document.body.classList.remove('menu-open');
    }
  }
})

async function toggleDropdown(button) {
  button.nextElementSibling.classList.toggle('open')
  button.classList.toggle('active');
}

async function zeigeStartseite(pushState = true) {
  console.log('zeigeStartseite aufgerufen');
  console.trace();
  document.getElementById('startseite').style.display = 'block';
  document.getElementById('rezept-anzeige').innerHTML = '';
  if (pushState) {
    // URL zurücksetzen 
    history.pushState({seite: 'start'}, '', '/');
  }
}

const aktiveFilter = new Set();

document.querySelectorAll('input[data-tag]').forEach(checkbox => {
  checkbox.addEventListener('change', () => {
    if (checkbox.checked) {
      aktiveFilter.add(checkbox.dataset.tag);
    } else {
      aktiveFilter.delete(checkbox.dataset.tag);
    }
    console.log(aktiveFilter); 
  });
});

const aktiveKategorie = new Set();

document.querySelectorAll('input[data-kategorie]').forEach(checkbox => {
  checkbox.addEventListener('change', () => {
    if (checkbox.checked) {
      aktiveKategorie.add(checkbox.dataset.kategorie);
    } else {
      aktiveKategorie.delete(checkbox.dataset.kategorie);
    }
    console.log(aktiveKategorie); 
  });
});

async function rezeptGenerator(){
  // Button Bilder Steuerung
  const btn = document.getElementById('btn-bild');
  btn.src = 'bilder/Tomate_zerplatzt_klein.png';
  await new Promise(resolve => setTimeout(resolve, 800)); // 800ms warten
  setTimeout(()=> btn.src = 'bilder/Tomate_ganz_klein.png', 500);

  // Alle Rezeptnamen laden
  const alleRezepte = await fetch('rezepte/index.json').then(r => r.json());
  // Alle Rezepte laden und Tags einlesen
  const rezepteMitTags = await Promise.all(alleRezepte.map(async name => {
    const text = await fetch(`rezepte/${name}.md`).then(r => r.text());
    const {data, content} = splitFrontmatter(text);
    console.log(name, data)
    const meta = JSON.parse(data);
    return {name, meta};
  }));
  // Tags Filtern
  const gewaehlteTags = [...aktiveFilter];
  const gewaehlteKategorie = [...aktiveKategorie];
  const maxDauer = Number(dauer_slider.value);
  const gefiltert = rezepteMitTags.filter(rezept => {
    //const kategoriePassend = gewaehlteKategorie.some(kat => rezept.meta.kategorie.includes(kat));
    const kategoriePassend = gewaehlteKategorie.length === 0 ||
    gewaehlteKategorie.some(kat => rezept.meta.kategorie.includes(kat));
    const tagsPassend = gewaehlteTags.length === 0 || 
    gewaehlteTags.some(tag => rezept.meta.tags.includes(tag));
    const dauerPassend = rezept.meta.dauer <= maxDauer;
    return kategoriePassend && tagsPassend && dauerPassend;
  });
  console.log("Passende Rezepte:", gefiltert.map(r => r.name));
  // Ergebnis anzeigen
  if (gefiltert.length === 0) {
    document.getElementById('rezept-anzeige').innerHTML = 
    '<p>Keine Rezepte gefunden.</p>';
  } else {
    const zufallsIndex = Math.floor(Math.random() * gefiltert.length);
    const gewaehltes = gefiltert[zufallsIndex];
    zeigeRezept(gewaehltes.name);
  }
}

function splitFrontmatter(text) {
  // Wenn Datei mit --- beginnt, alles bis zum zweiten --- entfernen
  const start = text.indexOf('---', 0);
  const ende = text.indexOf('---', 3);
  data = text.slice(start +3,ende).trim();
  content = text.slice(ende + 3).trim();
  return {data, content};
}

async function zeigeRezept(rezeptDatei, pushState = true) {
  console.log('zeigeRezept aufgerufen mit:', rezeptDatei);
  console.trace();

  const startseite = document.getElementById('startseite');
  console.log('display vorher:', startseite.style.display);
  startseite.style.display = 'none';
  console.log('display nachher:', startseite.style.display);

  const rezeptAnzeige = document.getElementById('rezept-anzeige');
  rezeptAnzeige.innerHTML = '';
  
  if(pushState){
    history.pushState({rezept: rezeptDatei}, '', `/${rezeptDatei}`);
  }
  try {
    // 1. Lade die Markdown-Datei
    const response = await fetch(`rezepte/${rezeptDatei}.md`);
    const markdownText = await response.text();
    const {data, content} = splitFrontmatter(markdownText);
    // console.log(data); --> IT WORKS :)
    
    // 2. Konvertiere Markdown zu HTML
    const htmlInhalt = marked.parse(content);

    // Umhülle den Inhalt mit <article class="rezept-karte">
    const rezeptMitKlasse = `<article class="rezept-karte">${htmlInhalt}</article>`;
    
    // 3. Zeige es im Hauptbereich an
    document.getElementById('rezept-anzeige').innerHTML = rezeptMitKlasse;
    
  } catch (error) {
    console.error('Fehler beim Laden:', error);
    document.getElementById('rezept-anzeige').innerHTML = 
      '<p>Rezept konnte nicht geladen werden.</p>';
  }
  // Nur schließen wenn sie offen ist
  const sidebar = document.getElementById('sidebar');
  if (sidebar.classList.contains('open')) {
    toggleMenu();
  }
}