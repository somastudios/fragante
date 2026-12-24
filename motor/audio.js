/* Audio · abrirlo le toma al celular hasta 100 ms, pero no baja nada. Se hace en un rato libre, nunca en medio de un toque. */
export function abreAudio() {
  try { navigator.audioSession.type = 'ambient' } catch {} // en iPhone: no le corta la música a nadie y respeta el botón de silencio
  try { return new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' }) } catch { return null }
}
