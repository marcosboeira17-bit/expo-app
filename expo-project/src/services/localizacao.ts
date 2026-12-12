import * as Location from 'expo-location';

// ==========================================
// LOCALIZAÇÃO (GPS) DA O.S.
// ==========================================
// Pega a posição atual do celular para salvar na O.S. e monta os links
// do Google Maps ("Como chegar" e "Abrir no mapa").
// ==========================================

export type PontoGps = {
  latitude: number;
  longitude: number;
  precisao: number | null; // metros
};

export async function obterLocalizacaoAtual(): Promise<PontoGps> {
  const permissao = await Location.requestForegroundPermissionsAsync();
  if (permissao.status !== 'granted') {
    throw new Error('Permissão de localização negada. Libere a localização para o app nas configurações do celular.');
  }

  const ligado = await Location.hasServicesEnabledAsync().catch(() => true);
  if (!ligado) {
    throw new Error('O GPS (localização) do celular está desligado. Ligue e tente de novo.');
  }

  let posicao: Location.LocationObject;
  try {
    posicao = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Highest });
  } catch {
    // Às vezes o GPS demora; tenta a última posição conhecida.
    const ultima = await Location.getLastKnownPositionAsync({ maxAge: 60_000 }).catch(() => null);
    if (!ultima) throw new Error('Não foi possível pegar a localização. Confira o GPS e tente de novo.');
    posicao = ultima;
  }

  return {
    latitude: Number(posicao.coords.latitude.toFixed(7)),
    longitude: Number(posicao.coords.longitude.toFixed(7)),
    precisao: posicao.coords.accuracy != null ? Math.round(posicao.coords.accuracy) : null,
  };
}

export function textoCoordenadas(latitude: number, longitude: number): string {
  return `${latitude.toFixed(6)}, ${longitude.toFixed(6)}`;
}

export function urlComoChegar(latitude: number, longitude: number): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${latitude.toFixed(7)},${longitude.toFixed(7)}`;
}

export function urlVerNoGoogleMaps(latitude: number, longitude: number): string {
  return `https://www.google.com/maps/search/?api=1&query=${latitude.toFixed(7)},${longitude.toFixed(7)}`;
}
