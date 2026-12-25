export function createRecorder({ mediaDevices, MediaRecorder, URL, Blob }) {
  let recorder = null, stream = null, chunks = [], url = null;
  const stopTracks = () => { stream?.getTracks?.().forEach(track => track.stop()); stream = null; };
  const stop = () => { if (recorder && recorder.state !== 'inactive') recorder.stop(); stopTracks(); };
  const record = async () => {
    stop(); if (url) URL.revokeObjectURL(url); url = null; chunks = [];
    stream = await mediaDevices.getUserMedia({ audio: true });
    const mimeType = ['audio/mp4', 'audio/webm'].find(type => MediaRecorder.isTypeSupported?.(type));
    recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
    recorder.ondataavailable = event => { if (event.data?.size) chunks.push(event.data); };
    recorder.onstop = () => { stopTracks(); url = URL.createObjectURL(new Blob(chunks, { type: recorder.mimeType })); };
    recorder.start(); return recorder;
  };
  const playback = () => url;
  const dispose = () => { stop(); if (url) URL.revokeObjectURL(url); url = null; };
  return { record, stop, playback, dispose };
}
