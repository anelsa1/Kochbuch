document.addEventListener('DOMContentLoaded', function() {
  importiereEinkaufsliste();
  const seite = location.hash.slice(1);   // "#Paella" -> "Paella"

  if (seite === 'einkaufsliste' || seite.startsWith('liste=')) {
    history.replaceState({ seite: 'einkaufsliste' }, '', '#einkaufsliste');
    zeigeEinkaufsliste(false);
  } else if (seite) {
    history.replaceState({ rezept: seite }, '', `#${seite}`);
    zeigeRezept(seite, false);
  } else {
    history.replaceState({ seite: 'start' }, '', location.pathname);
    zeigeStartseite(false);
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
  } else if (event.state && event.state.seite === 'einkaufsliste') {
    zeigeEinkaufsliste(false);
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
    history.pushState({seite: 'start'}, '', location.pathname);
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
     history.pushState({rezept: rezeptDatei}, '', `#${rezeptDatei}`);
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

    // 4. Zutaten-Tabelle skalierbar machen
    const article = document.querySelector('#rezept-anzeige .rezept-karte');
    if (article) {
      const zutaten = parseZutatenAusTabelle(article);
      ersetzeZutatenTabelleMitSkalierung(article, zutaten, rezeptDatei);
    }
    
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

// Liest die Zutaten-Tabelle (Menge | | | Zutat) aus dem gerenderten Rezept aus.
// Zeilen ohne Zutat (z.B. "**Sauce**") werden als Abschnitts-Überschrift erkannt.
function parseZutatenAusTabelle(article) {
  const tabelle = article.querySelector('table');
  if (!tabelle) return [];

  const zutaten = [];
  tabelle.querySelectorAll('tbody tr').forEach(zeile => {
    const zellen = zeile.querySelectorAll('td');
    if (zellen.length < 4) return;
    const menge = zellen[0].textContent.trim();   // 1. Spalte
    const zutat = zellen[3].textContent.trim();   // 4. Spalte
    if (!zutat) {
      if (menge) zutaten.push({ typ: 'abschnitt', text: menge });
    } else {
      zutaten.push({ typ: 'zutat', menge, zutat });
    }
  });
  return zutaten;
}

// Skaliert eine Mengenangabe wie "3EL" oder "1/2" um den angegebenen Faktor.
function skaliereMenge(mengeText, faktor) {
  if (!mengeText) return mengeText; // z.B. "Salz" ohne Menge -> unverändert

  const match = mengeText.match(/^(\d+)\s*\/\s*(\d+)|^(\d+(?:[.,]\d+)?)/);
  if (!match) return mengeText; // keine erkennbare Zahl am Anfang

  const zahl = match[1]
    ? parseInt(match[1], 10) / parseInt(match[2], 10) // "1/2" -> 0.5
    : parseFloat(match[3].replace(',', '.'));         // "1,5" -> 1.5

  const rest = mengeText.slice(match[0].length);      // Einheit, z.B. "EL"
  const skaliert = zahl * faktor;
  const skaliertText = Number.isInteger(skaliert)
    ? skaliert
    : skaliert.toFixed(2).replace(/\.?0+$/, '');

  return `${skaliertText}${rest}`;
}

// Ersetzt die rohe Markdown-Tabelle durch eine Liste mit Skalierungs-Buttons.
function ersetzeZutatenTabelleMitSkalierung(article, zutaten, rezeptName) {
  const tabelle = article.querySelector('table');
  if (!tabelle || zutaten.length === 0) return;

  let aktuellerFaktor = 1;

  let listeHtml = '<ul class="zutaten-liste">';
  zutaten.forEach((eintrag, index) => {
    if (eintrag.typ === 'abschnitt') {
      listeHtml += `<li class="zutaten-abschnitt">${eintrag.text}</li>`;
    } else {
      listeHtml += `
        <li class="zutaten-eintrag" id="zutat-${index}">
          <span class="zutaten-menge">${eintrag.menge}</span>
          <span class="zutaten-name">${eintrag.zutat}</span>
        </li>`; 
    }
  });
  listeHtml += '</ul>';

  const box = document.createElement('div');
  box.className = 'zutaten-box';
  box.innerHTML = `
    <div class="portionen-auswahl">
      <button class="btn-outline faktor-btn" data-faktor="0.5">×0.5</button>
      <button class="btn-outline faktor-btn active" data-faktor="1">×1</button>
      <button class="btn-outline faktor-btn" data-faktor="2">×2</button>
      <button class="btn-outline faktor-btn" data-faktor="3">×3</button>
      <button class="btn-outline faktor-btn" data-faktor="4">×4</button>
    </div>
    ${listeHtml}
    <button class="btn-outline einkaufsliste-btn">Zur Einkaufsliste hinzufügen</button>
    <p class="einkaufsliste-status"></p>`;

  tabelle.replaceWith(box);

  box.querySelectorAll('.faktor-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      aktuellerFaktor = parseFloat(btn.dataset.faktor);
      box.querySelectorAll('.faktor-btn').forEach(b => b.classList.toggle('active', b === btn));

      zutaten.forEach((eintrag, index) => {
        if (eintrag.typ !== 'zutat') return;
        const zeile = box.querySelector(`#zutat-${index} .zutaten-menge`);
        if (zeile) zeile.textContent = skaliereMenge(eintrag.menge, aktuellerFaktor);
      });
    });
  });

  const statusEl = box.querySelector('.einkaufsliste-status');
  box.querySelector('.einkaufsliste-btn').addEventListener('click', () => {
    zutatenZuEinkaufslisteHinzufuegen(rezeptName, zutaten, aktuellerFaktor, statusEl);
  });
}

const EINKAUFSLISTE_KEY = 'einkaufsliste';
let einkaufslisteAnsicht = 'rezept'; // Standard: nach Rezept sortiert

function ladeEinkaufsliste() {
  try {
    return JSON.parse(localStorage.getItem(EINKAUFSLISTE_KEY)) || [];
  } catch (e) {
    return [];
  }
}

function speichereEinkaufsliste(liste) {
  localStorage.setItem(EINKAUFSLISTE_KEY, JSON.stringify(liste));
}

async function zeigeEinkaufsliste(pushState = true) {
  document.getElementById('startseite').style.display = 'none';
  if (pushState) {
    history.pushState({ seite: 'einkaufsliste' }, '', '#einkaufsliste');
  }
  renderEinkaufsliste();

  const sidebar = document.getElementById('sidebar');
  if (sidebar.classList.contains('open')) {
    toggleMenu();
  }
}

function renderEinkaufsliste() {
  const liste = ladeEinkaufsliste();
  const container = document.getElementById('rezept-anzeige');

  const auswahlHtml = `
    <div class="ansicht-auswahl">
      <button class="btn-outline ansicht-btn ${einkaufslisteAnsicht === 'rezept' ? 'active' : ''}" data-ansicht="rezept">Nach Rezept</button>
      <button class="btn-outline ansicht-btn ${einkaufslisteAnsicht === 'zutat' ? 'active' : ''}" data-ansicht="zutat">Nach Zutat</button>
    </div>`;

  const inhaltHtml = liste.length === 0
    ? '<p>Deine Einkaufsliste ist leer.</p>'
    : (einkaufslisteAnsicht === 'rezept' ? renderNachRezept(liste) : renderNachZutat(liste));

  container.innerHTML = `
    <article class="rezept-karte einkaufsliste-karte">
      <h2>Einkaufsliste</h2>
      ${auswahlHtml}
      ${inhaltHtml}
      ${liste.length ? '<button class="btn-outline teilen-btn">Liste teilen</button>' : ''}
    </article>`;

  document.querySelectorAll('.ansicht-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      einkaufslisteAnsicht = btn.dataset.ansicht;
      renderEinkaufsliste();
    });
  });

  document.querySelectorAll('.entfernen-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      entferneRezeptAusListe(btn.dataset.rezept);
    });
  });

  document.querySelector('.teilen-btn')?.addEventListener('click', teileEinkaufsliste);

  document.querySelectorAll('.gekauft-box').forEach(box => {
  box.addEventListener('change', () => {
    liste[Number(box.dataset.index)].gekauft = box.checked;
    speichereEinkaufsliste(liste);   // bleibt nach dem Neuladen erhalten
  });
});
}

function renderNachRezept(liste) {
  const gruppen = new Map();
  liste.forEach(eintrag => {
    if (!gruppen.has(eintrag.rezept)) gruppen.set(eintrag.rezept, []);
    gruppen.get(eintrag.rezept).push(eintrag);
  });

  let html = '';
  gruppen.forEach((eintraege, rezeptName) => {
    html += `
      <div class="rezept-gruppe-kopf">
        <h3>${rezeptName.replace(/_/g, ' ')}</h3>
        <button class="btn-outline entfernen-btn" data-rezept="${rezeptName}">Rezept entfernen</button>
      </div>
      <ul class="zutaten-liste">`;
    eintraege.forEach(eintrag => {
      html += renderEintrag(eintrag, liste.indexOf(eintrag));
    });
    html += `</ul>`;
  });
  return html;
}

function renderNachZutat(liste) {
  const gruppen = new Map();
  liste.forEach(eintrag => {
    const key = eintrag.zutat.trim().toLowerCase();
    if (!gruppen.has(key)) gruppen.set(key, { name: eintrag.zutat, eintraege: [] });
    gruppen.get(key).eintraege.push(eintrag);
  });

  let html = '';
  gruppen.forEach(gruppe => {
    html += `<h3>${gruppe.name}</h3><ul class="zutaten-liste">`;
    gruppe.eintraege.forEach(eintrag => {
      html += renderEintrag(eintrag, liste.indexOf(eintrag), `<em>(${eintrag.rezept.replace(/_/g, ' ')})</em>`);
    });
    html += `</ul>`;
  });
  return html;
}

function zutatenZuEinkaufslisteHinzufuegen(rezeptName, zutaten, faktor, statusEl) {
  const liste = ladeEinkaufsliste();
  const bereitsVorhanden = liste.some(e => e.rezept === rezeptName);

  if (bereitsVorhanden) {
    statusEl.textContent = 'Dieses Rezept ist bereits auf der Einkaufsliste.';
    statusEl.className = 'einkaufsliste-status fehler';
    return;
  }

  zutaten.forEach(eintrag => {
    if (eintrag.typ !== 'zutat') return;
    liste.push({
      zutat: eintrag.zutat,
      menge: skaliereMenge(eintrag.menge, faktor),
      rezept: rezeptName,
      gekauft: false
    });
  });

  speichereEinkaufsliste(liste);
  statusEl.textContent = 'Zutaten wurden zur Einkaufsliste hinzugefügt.';
  statusEl.className = 'einkaufsliste-status erfolg';
}

function entferneRezeptAusListe(rezeptName) {
  const liste = ladeEinkaufsliste().filter(e => e.rezept !== rezeptName);
  speichereEinkaufsliste(liste);
  renderEinkaufsliste();
}

function renderEintrag(eintrag, index, zusatz = '') {
  return `
    <li>
      <label class="einkauf-eintrag">
        <input type="checkbox" class="gekauft-box" data-index="${index}" ${eintrag.gekauft ? 'checked' : ''}>
        <span class="zutaten-menge">${eintrag.menge}</span>
        <span class="zutaten-name">${eintrag.zutat} ${zusatz}</span>
      </label>
    </li>`;
}

async function teileEinkaufsliste() {
  const daten = ladeEinkaufsliste().map(e => [e.rezept, e.menge, e.zutat, e.gekauft ? 1 : 0]);
  const link = `${location.origin}${location.pathname}#liste=${encodeURIComponent(JSON.stringify(daten))}`;

  try {
    if (navigator.share) {
      await navigator.share({ title: 'Einkaufsliste', url: link }); // Teilen-Menü am Handy
    } else {
      await navigator.clipboard.writeText(link);
      alert('Link kopiert!');
    }
  } catch (e) {
    if (e.name !== 'AbortError') prompt('Link zum Kopieren:', link); // AbortError = abgebrochen
  }
}

function importiereEinkaufsliste() {
  if (!location.hash.startsWith('#liste=')) return;   // kein geteilter Link
  try {
    const daten = JSON.parse(decodeURIComponent(location.hash.slice('#liste='.length)));
    // Zeichen entfernen, mit denen jemand HTML in deine Seite schmuggeln könnte
    const sauber = wert => String(wert).replace(/[<>"'&]/g, '');
    const liste = daten.map(([rezept, menge, zutat, gekauft]) => ({
      rezept: sauber(rezept), menge: sauber(menge), zutat: sauber(zutat), gekauft: gekauft === 1
    }));

    if (ladeEinkaufsliste().length === 0 || confirm('Vorhandene Einkaufsliste ersetzen?')) {
      speichereEinkaufsliste(liste);
    }
  } catch (e) {
    alert('Der Link ist ungültig oder unvollständig.');
  }
}