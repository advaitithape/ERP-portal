// Stable device fingerprint stored in localStorage
export function getDeviceId() {
  let id = localStorage.getItem("device_id");
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem("device_id", id);
  }
  return id;
}

export function getLocation() {
  return new Promise((resolve) => {
    if (!navigator.geolocation) return resolve({ latitude: 28.6139, longitude: 77.2090 });
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ latitude: pos.coords.latitude, longitude: pos.coords.longitude }),
      () => resolve({ latitude: 28.6139, longitude: 77.2090 })
    );
  });
}
