const form = document.querySelector("#distance-form");
const submitButton = document.querySelector("#submit-button");
const statusEl = document.querySelector("#status");
const resultEl = document.querySelector("#result");
const originNameEl = document.querySelector("#origin-name");
const destinationNameEl = document.querySelector("#destination-name");
const distanceEl = document.querySelector("#distance");
const mapLinkEl = document.querySelector("#map-link");

const NOMINATIM_ENDPOINT = "https://nominatim.openstreetmap.org/search";

const text = {
  missingInput: "\ucd9c\ubc1c\uc9c0\uc640 \ub3c4\ucc29\uc9c0\ub97c \ubaa8\ub450 \uc785\ub825\ud574 \uc8fc\uc138\uc694.",
  lookingUp: "\uc7a5\uc18c\ub97c \uc870\ud68c\ud558\uace0 \uc788\uc2b5\ub2c8\ub2e4...",
  complete: "\uc870\ud68c\uac00 \uc644\ub8cc\ub418\uc5c8\uc2b5\ub2c8\ub2e4.",
  serviceError: "\uc7a5\uc18c \uc870\ud68c \uc11c\ube44\uc2a4\uac00 \uc751\ub2f5\ud558\uc9c0 \uc54a\uc2b5\ub2c8\ub2e4. \uc7a0\uc2dc \ud6c4 \ub2e4\uc2dc \uc2dc\ub3c4\ud574 \uc8fc\uc138\uc694.",
  genericError: "\uac70\ub9ac \uacc4\uc0b0 \uc911 \ubb38\uc81c\uac00 \ubc1c\uc0dd\ud588\uc2b5\ub2c8\ub2e4.",
  notFoundPrefix: "\uc7a5\uc18c\ub97c \ucc3e\uc9c0 \ubabb\ud588\uc2b5\ub2c8\ub2e4.",
  notFoundHint: "\uc2e4\uc81c \uba85\uce6d\uc774\ub098 \uc8fc\uc18c\ub85c \ub2e4\uc2dc \uc785\ub825\ud574 \uc8fc\uc138\uc694.",
  calculating: "\uacc4\uc0b0 \uc911...",
  calculate: "\uac70\ub9ac \uacc4\uc0b0",
};

form.addEventListener("submit", async (event) => {
  event.preventDefault();

  const formData = new FormData(form);
  const originQuery = String(formData.get("origin")).trim();
  const destinationQuery = String(formData.get("destination")).trim();

  if (!originQuery || !destinationQuery) {
    showStatus(text.missingInput, true);
    return;
  }

  setLoading(true);
  showStatus(text.lookingUp);
  resultEl.hidden = true;

  try {
    const [origin, destination] = await Promise.all([
      findPlace(originQuery),
      findPlace(destinationQuery),
    ]);

    const distanceKm = getDistanceKm(origin, destination);
    renderResult(origin, destination, distanceKm);
    showStatus(text.complete);
  } catch (error) {
    showStatus(error.message || text.genericError, true);
  } finally {
    setLoading(false);
  }
});

async function findPlace(query) {
  const params = new URLSearchParams({
    q: query,
    format: "jsonv2",
    limit: "1",
    addressdetails: "1",
  });

  const response = await fetch(`${NOMINATIM_ENDPOINT}?${params.toString()}`, {
    headers: {
      Accept: "application/json",
    },
  });

  if (!response.ok) {
    throw new Error(text.serviceError);
  }

  const places = await response.json();
  if (!Array.isArray(places) || places.length === 0) {
    throw new Error(`"${query}" ${text.notFoundPrefix} ${text.notFoundHint}`);
  }

  const place = places[0];
  return {
    name: place.display_name,
    lat: Number(place.lat),
    lon: Number(place.lon),
  };
}

function getDistanceKm(origin, destination) {
  const earthRadiusKm = 6371;
  const deltaLat = toRadians(destination.lat - origin.lat);
  const deltaLon = toRadians(destination.lon - origin.lon);
  const originLat = toRadians(origin.lat);
  const destinationLat = toRadians(destination.lat);

  const haversine =
    Math.sin(deltaLat / 2) ** 2 +
    Math.cos(originLat) * Math.cos(destinationLat) * Math.sin(deltaLon / 2) ** 2;

  return earthRadiusKm * 2 * Math.atan2(Math.sqrt(haversine), Math.sqrt(1 - haversine));
}

function toRadians(degrees) {
  return degrees * (Math.PI / 180);
}

function renderResult(origin, destination, distanceKm) {
  originNameEl.textContent = origin.name;
  destinationNameEl.textContent = destination.name;
  distanceEl.textContent = formatDistance(distanceKm);
  mapLinkEl.href = buildMapLink(origin, destination);
  resultEl.hidden = false;
}

function formatDistance(distanceKm) {
  if (distanceKm < 1) {
    return `${Math.round(distanceKm * 1000).toLocaleString("ko-KR")} m`;
  }

  return `${distanceKm.toLocaleString("ko-KR", {
    maximumFractionDigits: 2,
  })} km`;
}

function buildMapLink(origin, destination) {
  const minLat = Math.min(origin.lat, destination.lat);
  const maxLat = Math.max(origin.lat, destination.lat);
  const minLon = Math.min(origin.lon, destination.lon);
  const maxLon = Math.max(origin.lon, destination.lon);
  const margin = 0.03;
  const left = minLon - margin;
  const bottom = minLat - margin;
  const right = maxLon + margin;
  const top = maxLat + margin;
  const markerParams = `mlat=${origin.lat}&mlon=${origin.lon}`;

  return `https://www.openstreetmap.org/?bbox=${left},${bottom},${right},${top}&${markerParams}#map=12/${origin.lat}/${origin.lon}`;
}

function showStatus(message, isError = false) {
  statusEl.textContent = message;
  statusEl.classList.toggle("error", isError);
}

function setLoading(isLoading) {
  submitButton.disabled = isLoading;
  submitButton.textContent = isLoading ? text.calculating : text.calculate;
}
