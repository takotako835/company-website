/**
 * 動画のプレビューと、書き出し用の共通部品(build.mjs が、入口のファイルごと1本にまとめて HTML に埋め込む)。
 * - ページを開くと、動画が繰り返し再生される
 * - build.mjs からは window.__ad を通して、止め絵の取り出しと録画を行う
 */
export interface Spec {
  /** 時刻 t(秒)の絵を描く */
  draw: (ctx: CanvasRenderingContext2D, t: number) => void;
  /** 長さ(秒) */
  duration: number;
  /** 止め絵を取り出す時刻(秒) */
  stills: number[];
}

const FPS = 30;

declare global {
  interface Window {
    __ad: {
      still: (t: number, type?: string) => string;
      record: (bitsPerSecond: number, audioUrl?: string) => Promise<{ type: string; base64: string; frames: number; audioSeconds: number }>;
      pickType: () => string;
      stills: number[];
      ready: Promise<unknown>;
    };
  }
}

export function start(spec: Spec): void {
  const canvas = document.getElementById('ad') as HTMLCanvasElement;
  const ctx = canvas.getContext('2d')!;
  let playing = true;

  function loop(): void {
    if (playing) spec.draw(ctx, (performance.now() / 1000) % spec.duration);
    requestAnimationFrame(loop);
  }

  /** 時刻 t の絵を data URL で返す(既定は PNG。LPの再生前の絵は、軽い WebP にする) */
  function still(t: number, type = 'image/png'): string {
    playing = false;
    spec.draw(ctx, t);
    return canvas.toDataURL(type, 0.9);
  }

  /** 録画に使える形式を、望ましい順に調べる */
  function pickType(audio = false): string {
    const types = audio
      ? ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4;codecs=avc1.42E028,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm']
      : ['video/mp4;codecs=avc1.640028', 'video/mp4;codecs=avc1.42E028', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'];
    return types.find((type) => MediaRecorder.isTypeSupported(type)) ?? '';
  }

  /** 1コマずつ描いて録画する。audioUrl があれば、その音声(語り)を頭から重ねて一緒に録る。結果は base64 にして返す */
  async function record(bitsPerSecond: number, audioUrl?: string): Promise<{ type: string; base64: string; frames: number; audioSeconds: number }> {
    playing = false;
    const type = pickType(Boolean(audioUrl));
    if (!type) throw new Error('このブラウザーでは録画できません');
    const stream = canvas.captureStream(0);
    const track = stream.getVideoTracks()[0] as MediaStreamTrack & { requestFrame: () => void };
    let source: AudioBufferSourceNode | null = null;
    let audioSeconds = 0;
    if (audioUrl) {
      const audioContext = new AudioContext();
      const buffer = await audioContext.decodeAudioData(await (await fetch(audioUrl)).arrayBuffer());
      audioSeconds = buffer.duration;
      const destination = audioContext.createMediaStreamDestination();
      source = audioContext.createBufferSource();
      source.buffer = buffer;
      source.connect(destination);
      stream.addTrack(destination.stream.getAudioTracks()[0]!);
      await audioContext.resume();
    }
    const recorder = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: bitsPerSecond, audioBitsPerSecond: 128_000 });
    const chunks: Blob[] = [];
    recorder.ondataavailable = (event) => { if (event.data.size) chunks.push(event.data); };
    const stopped = new Promise<void>((resolve) => { recorder.onstop = () => resolve(); });

    const total = Math.round(spec.duration * FPS);
    spec.draw(ctx, 0);
    recorder.start();
    source?.start();
    const begin = performance.now();
    let frames = 0;
    // 実時間に合わせて1コマずつ送る(録画の時刻は実時間で付くため)
    for (let i = 0; i < total; i++) {
      const wait = begin + (i * 1000) / FPS - performance.now();
      if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
      spec.draw(ctx, i / FPS);
      track.requestFrame();
      frames++;
    }
    // 最後のコマを、1コマ分の長さだけ残してから止める
    await new Promise((resolve) => setTimeout(resolve, Math.max(0, begin + (total * 1000) / FPS - performance.now())));
    spec.draw(ctx, spec.duration);
    track.requestFrame();
    await new Promise((resolve) => setTimeout(resolve, 120));
    recorder.stop();
    await stopped;

    const bytes = new Uint8Array(await new Blob(chunks).arrayBuffer());
    let binary = '';
    for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    return { type, base64: btoa(binary), frames, audioSeconds };
  }

  // 書体を読み込んでから描く(読み込み前に描くと、別の書体で出てしまう)
  const ready = Promise.all([
    document.fonts.load('900 80px "LP Gothic Black"', '余裕'),
    document.fonts.load('400 80px "Anton"', '100kg'),
  ]).then(() => document.fonts.ready);
  window.__ad = { still, record, pickType, stills: spec.stills, ready };
  void ready.then(loop);
}
