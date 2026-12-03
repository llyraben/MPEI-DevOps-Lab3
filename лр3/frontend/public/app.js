const API = '/api/v1';

const map = L.map('map').setView([55.7558, 37.6173], 11);
L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
  attribution: '&copy; OpenStreetMap contributors',
  maxZoom: 19,
}).addTo(map);

const clusters = L.markerClusterGroup({
  showCoverageOnHover: false,
  maxClusterRadius: 60,
  iconCreateFunction(cluster) {
    const n = cluster.getChildCount();
    return L.divIcon({
      html: `<div class="cluster-inner">${n}</div>`,
      className: 'event-cluster',
      iconSize: L.point(40, 40),
    });
  },
});
map.addLayer(clusters);

const panel = document.getElementById('panel');
const statusEl = document.getElementById('status');

function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({
    '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
  }[c]));
}

function fmtDate(iso) {
  if (!iso) return '';
  return new Date(iso).toLocaleString('ru-RU', {
    day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit',
  });
}

function closePanel() {
  panel.style.display = 'none';
  panel.innerHTML = '';
}

function showList(title, items) {
  panel.innerHTML = `
    <button id="closePanel" title="Закрыть">×</button>
    <h3>${escapeHtml(title)}</h3>
    <ul>${
      items.map(e => `
        <li>
          <b>${escapeHtml(e.title)}</b>
          <small>${fmtDate(e.starts_at)} · ${escapeHtml(e.venue?.name ?? '')} · ${e.price_rub} ₽</small>
          <small>${escapeHtml(e.genre_code)} · ${e.age_rating}+ · свободно: ${e.available_tickets}</small>
        </li>`).join('')
    }</ul>`;
  panel.style.display = 'block';
  document.getElementById('closePanel').addEventListener('click', closePanel);
}

async function loadEvents() {
  try {
    const res = await fetch(`${API}/events/geojson?limit=1000`);
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      throw new Error(body?.error?.code || ('HTTP ' + res.status));
    }
    const geo = await res.json();
    const features = geo.features ?? [];

    const layers = features.map(f => {
      const [lon, lat] = f.geometry.coordinates;
      const props = f.properties;
      const marker = L.marker([lat, lon], { title: props.title });
      marker.bindPopup(
        `<b>${escapeHtml(props.title)}</b><br>` +
        `${fmtDate(props.starts_at)}<br>` +
        `${escapeHtml(props.venue?.name ?? '')}<br>` +
        `${escapeHtml(props.venue?.formatted_address ?? '')}`
      );
      marker.__event = props;
      return marker;
    });

    clusters.addLayers(layers);
    statusEl.textContent =
      `Событий на карте: ${features.length}. Нажмите на кластер, чтобы увидеть список.`;

    clusters.on('clusterclick', (e) => {
      const children = e.layer.getAllChildMarkers();
      showList(`События в кластере (${children.length})`, children.map(m => m.__event));
    });

    clusters.on('click', (e) => {
      if (e.layer?.__event) showList('Событие', [e.layer.__event]);
    });

    if (features.length === 0) {
      statusEl.textContent = 'Событий с координатами не найдено (status=published).';
    }
  } catch (err) {
    console.error(err);
    statusEl.textContent = 'Ошибка загрузки: ' + err.message;
  }
}

loadEvents();